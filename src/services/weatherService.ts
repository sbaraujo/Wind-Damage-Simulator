import {
  COMPASS_DIRECTIONS,
  CompassDirection16,
  ForecastPoint,
  WeatherDataset,
  WindRecord,
  WindRoseBin,
} from '../types/sygma';
import { degreesToDirection, directionToDegrees } from '../engine/nbr6123';

export interface WeatherSourceAdapter {
  id: string;
  nome: string;
  url: string;
  status: 'ativo_api_publica' | 'requer_token_ou_backend' | 'importacao_csv';
  statusLabel: string;
  cobertura: string;
}

export const WEATHER_SOURCES: WeatherSourceAdapter[] = [
  {
    id: 'open_meteo',
    nome: 'Open-Meteo (GFS / ECMWF ERA5)',
    url: 'https://open-meteo.com/',
    status: 'ativo_api_publica',
    statusLabel: 'Integrado diretamente (previsão 7 dias + reanálise ERA5)',
    cobertura: 'Global · Sem chave de API · Séries horárias e diárias',
  },
  {
    id: 'inmet',
    nome: 'INMET / BDMEP',
    url: 'https://bdmep.inmet.gov.br/',
    status: 'requer_token_ou_backend',
    statusLabel: 'Adaptador CSV pronto · API direta requer token/proxy',
    cobertura: 'Estações meteorológicas oficiais do Brasil',
  },
  {
    id: 'nasa_power',
    nome: 'NASA POWER',
    url: 'https://power.larc.nasa.gov/',
    status: 'requer_token_ou_backend',
    statusLabel: 'Adaptador planejado para série histórica complementar',
    cobertura: 'Reanálise MERRA-2 global',
  },
  {
    id: 'cptec',
    nome: 'CPTEC / INPE',
    url: 'https://www.cptec.inpe.br/',
    status: 'importacao_csv',
    statusLabel: 'Integração via importação manual/backend',
    cobertura: 'Previsões regionais e alertas no Brasil',
  },
];

export function buildWindRose(records: WindRecord[]): {
  windRose: WindRoseBin[];
  predominantDirection: CompassDirection16;
  predominantPct: number;
  meanSpeedMs: number;
  maxGustMs: number;
} {
  const buckets: Record<CompassDirection16, { count: number; sumSpeed: number; maxGust: number }> = {} as Record<
    CompassDirection16,
    { count: number; sumSpeed: number; maxGust: number }
  >;
  COMPASS_DIRECTIONS.forEach((d) => {
    buckets[d] = { count: 0, sumSpeed: 0, maxGust: 0 };
  });

  let totalSpeed = 0;
  let globalMaxGust = 0;

  records.forEach((r) => {
    const b = buckets[r.direcao];
    if (!b) return;
    b.count += 1;
    b.sumSpeed += r.velocidadeMediaMs;
    if (r.rajadaMaxMs > b.maxGust) b.maxGust = r.rajadaMaxMs;
    totalSpeed += r.velocidadeMediaMs;
    if (r.rajadaMaxMs > globalMaxGust) globalMaxGust = r.rajadaMaxMs;
  });

  const total = Math.max(1, records.length);
  const windRose: WindRoseBin[] = COMPASS_DIRECTIONS.map((direction) => {
    const b = buckets[direction];
    return {
      direction,
      angleDeg: directionToDegrees(direction),
      frequencyPct: Number(((b.count / total) * 100).toFixed(1)),
      meanSpeedMs: b.count > 0 ? Number((b.sumSpeed / b.count).toFixed(1)) : 0,
      maxGustMs: Number(b.maxGust.toFixed(1)),
      count: b.count,
    };
  });

  const dominant = [...windRose].sort((a, b) => b.frequencyPct - a.frequencyPct)[0];
  return {
    windRose,
    predominantDirection: dominant?.direction ?? 'ENE',
    predominantPct: dominant?.frequencyPct ?? 0,
    meanSpeedMs: records.length > 0 ? Number((totalSpeed / records.length).toFixed(1)) : 0,
    maxGustMs: Number(globalMaxGust.toFixed(1)),
  };
}

/**
 * Consulta REAL à API pública Open-Meteo (previsão 7 dias + arquivo ERA5 diário dos últimos 5 anos)
 * para a latitude e longitude reais do imóvel cadastrado.
 */
export async function fetchOpenMeteoWeather(
  propertyId: string,
  latitude: number,
  longitude: number
): Promise<WeatherDataset> {
  const warnings: string[] = [];

  // 1) Previsão 7 dias (velocidade em m/s)
  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m,temperature_2m&wind_speed_unit=ms&forecast_days=7&timezone=America%2FSao_Paulo`;
  const forecastRes = await fetch(forecastUrl);
  if (!forecastRes.ok) {
    throw new Error(`Open-Meteo retornou erro HTTP ${forecastRes.status} na consulta de previsão.`);
  }
  const forecastJson = await forecastRes.json();

  const forecast: ForecastPoint[] = [];
  const times: string[] = forecastJson.hourly?.time ?? [];
  const ws: number[] = forecastJson.hourly?.wind_speed_10m ?? [];
  const wg: number[] = forecastJson.hourly?.wind_gusts_10m ?? [];
  const wd: number[] = forecastJson.hourly?.wind_direction_10m ?? [];
  const temp: number[] = forecastJson.hourly?.temperature_2m ?? [];

  for (let i = 0; i < times.length; i += 3) {
    const t = times[i];
    const deg = wd[i] ?? 0;
    const d = new Date(t);
    forecast.push({
      time: t,
      label: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}h`,
      windSpeedMs: Number((ws[i] ?? 0).toFixed(1)),
      windGustMs: Number((wg[i] ?? 0).toFixed(1)),
      windDirDeg: Math.round(deg),
      direction: degreesToDirection(deg),
      temperatureC: Number((temp[i] ?? 0).toFixed(1)),
    });
  }

  // 2) Reanálise ERA5 diária (5 anos completos até ontem)
  const today = new Date();
  const endDate = new Date(today.getTime() - 2 * 86400000);
  const startDate = new Date(endDate.getFullYear() - 5, 0, 1);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);

  let records: WindRecord[] = [];
  const yearlyMap: Record<number, { maxGust: number; sumMean: number; count: number }> = {};

  try {
    const archiveUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}&start_date=${fmt(startDate)}&end_date=${fmt(endDate)}&daily=wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant&wind_speed_unit=ms&timezone=America%2FSao_Paulo`;
    const archiveRes = await fetch(archiveUrl);
    if (archiveRes.ok) {
      const archiveJson = await archiveRes.json();
      const dTimes: string[] = archiveJson.daily?.time ?? [];
      const dMean: number[] = archiveJson.daily?.wind_speed_10m_max ?? [];
      const dGust: number[] = archiveJson.daily?.wind_gusts_10m_max ?? [];
      const dDir: number[] = archiveJson.daily?.wind_direction_10m_dominant ?? [];

      records = dTimes.map((dateStr, idx) => {
        const mean = Number((dMean[idx] ?? 0).toFixed(1));
        const gust = Number((dGust[idx] ?? mean).toFixed(1));
        const deg = dDir[idx] ?? 0;
        const year = Number(dateStr.slice(0, 4));
        if (!yearlyMap[year]) yearlyMap[year] = { maxGust: 0, sumMean: 0, count: 0 };
        if (gust > yearlyMap[year].maxGust) yearlyMap[year].maxGust = gust;
        yearlyMap[year].sumMean += mean;
        yearlyMap[year].count += 1;

        return {
          data: dateStr,
          hora: '12:00',
          velocidadeMediaMs: mean,
          rajadaMaxMs: gust,
          direcaoGraus: Math.round(deg),
          direcao: degreesToDirection(deg),
          fonte: 'Open-Meteo ERA5',
          qualidade: 'reanalise',
        };
      });
    } else {
      warnings.push('Arquivo histórico ERA5 indisponível no momento; exibindo apenas previsão de 7 dias.');
    }
  } catch {
    warnings.push('Não foi possível acessar o arquivo histórico ERA5; verifique sua conectividade.');
  }

  const annualMaximaMs = Object.keys(yearlyMap)
    .map(Number)
    .sort()
    .map((year) => ({
      year,
      maxGustMs: Number(yearlyMap[year].maxGust.toFixed(1)),
      meanSpeedMs: Number((yearlyMap[year].sumMean / Math.max(1, yearlyMap[year].count)).toFixed(1)),
    }));

  if (annualMaximaMs.length < 10) {
    warnings.push(
      `Série de reanálise contém ${annualMaximaMs.length} anos (${fmt(startDate)} a ${fmt(endDate)}). Não extrapolar para períodos de retorno longos sem validação de estação INMET/BDMEP.`
    );
  }

  const roseInput =
    records.length > 0
      ? records
      : forecast.map((f) => ({
          data: f.time.slice(0, 10),
          hora: f.time.slice(11, 16),
          velocidadeMediaMs: f.windSpeedMs,
          rajadaMaxMs: f.windGustMs,
          direcaoGraus: f.windDirDeg,
          direcao: f.direction,
          fonte: 'Open-Meteo Forecast',
          qualidade: 'reanalise' as const,
        }));

  const stats = buildWindRose(roseInput);

  return {
    propertyId,
    source: 'Open-Meteo (GFS + ERA5)',
    fetchedAt: new Date().toISOString(),
    periodStart: records[0]?.data ?? forecast[0]?.time.slice(0, 10) ?? '',
    periodEnd: records[records.length - 1]?.data ?? forecast[forecast.length - 1]?.time.slice(0, 10) ?? '',
    latitude,
    longitude,
    isLiveApi: true,
    records,
    forecast,
    windRose: stats.windRose,
    annualMaximaMs,
    predominantDirection: stats.predominantDirection,
    predominantPct: stats.predominantPct,
    meanSpeedMs: stats.meanSpeedMs,
    maxGustMs: stats.maxGustMs,
    warnings,
  };
}

/**
 * Importação real de arquivo CSV (ex.: BDMEP/INMET ou planilha própria).
 * Colunas esperadas (flexíveis): data, hora, velocidade_ms (ou velocidade), rajada_ms (ou rajada), direcao_graus (ou direcao)
 */
export function parseWindCsv(csvText: string, propertyId: string, lat: number, lng: number): WeatherDataset {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('CSV vazio ou sem registros suficientes.');
  }
  const sep = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(sep).map((h) => h.trim().toLowerCase());

  const findIdx = (names: string[]) => headers.findIndex((h) => names.some((n) => h.includes(n)));
  const iData = findIdx(['data', 'date']);
  const iHora = findIdx(['hora', 'time']);
  const iVel = findIdx(['velocidade', 'speed', 'vel']);
  const iRaj = findIdx(['rajada', 'gust']);
  const iDir = findIdx(['direcao', 'direção', 'dir']);

  if (iVel === -1) {
    throw new Error('Coluna de velocidade do vento não encontrada no CSV (ex.: velocidade_ms).');
  }

  const records: WindRecord[] = [];
  const yearlyMap: Record<number, { maxGust: number; sumMean: number; count: number }> = {};

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(sep).map((c) => c.trim().replace(',', '.'));
    const vel = parseFloat(cols[iVel] ?? '0');
    if (Number.isNaN(vel)) continue;
    const raj = iRaj >= 0 ? parseFloat(cols[iRaj] ?? String(vel)) || vel : vel;
    const dirDeg = iDir >= 0 ? parseFloat(cols[iDir] ?? '0') || 0 : 0;
    const data = iData >= 0 ? cols[iData] : `2025-01-${String((i % 28) + 1).padStart(2, '0')}`;
    const hora = iHora >= 0 ? cols[iHora] : '12:00';
    const yearMatch = data.match(/(19|20)\d{2}/);
    const year = yearMatch ? Number(yearMatch[0]) : 2025;

    if (!yearlyMap[year]) yearlyMap[year] = { maxGust: 0, sumMean: 0, count: 0 };
    if (raj > yearlyMap[year].maxGust) yearlyMap[year].maxGust = raj;
    yearlyMap[year].sumMean += vel;
    yearlyMap[year].count += 1;

    records.push({
      data,
      hora,
      velocidadeMediaMs: vel,
      rajadaMaxMs: raj,
      direcaoGraus: Math.round(dirDeg),
      direcao: degreesToDirection(dirDeg),
      fonte: 'CSV Importado',
      qualidade: 'importado',
    });
  }

  if (records.length === 0) {
    throw new Error('Nenhum registro numérico válido encontrado no arquivo CSV.');
  }

  const stats = buildWindRose(records);
  const annualMaximaMs = Object.keys(yearlyMap)
    .map(Number)
    .sort()
    .map((year) => ({
      year,
      maxGustMs: Number(yearlyMap[year].maxGust.toFixed(1)),
      meanSpeedMs: Number((yearlyMap[year].sumMean / Math.max(1, yearlyMap[year].count)).toFixed(1)),
    }));

  return {
    propertyId,
    source: 'Arquivo CSV Importado pelo Usuário',
    fetchedAt: new Date().toISOString(),
    periodStart: records[0].data,
    periodEnd: records[records.length - 1].data,
    latitude: lat,
    longitude: lng,
    isLiveApi: false,
    records,
    forecast: [],
    windRose: stats.windRose,
    annualMaximaMs,
    predominantDirection: stats.predominantDirection,
    predominantPct: stats.predominantPct,
    meanSpeedMs: stats.meanSpeedMs,
    maxGustMs: stats.maxGustMs,
    warnings: ['Dados importados manualmente — confirme unidades (m/s) e integridade da série.'],
  };
}
