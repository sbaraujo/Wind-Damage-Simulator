import { Property, SimulationSnapshot } from '../types/sygma';

export interface SolverAdapterInfo {
  id: 'opensees' | 'calculix' | 'openfoam' | 'abaqus' | 'rwind';
  nome: string;
  categoria: 'FEM / Não Linear' | 'CFD / Aerodinâmica';
  licenca: string;
  status: 'adaptador_pronto' | 'requer_backend_python' | 'licenca_externa';
  statusLabel: string;
  descricao: string;
  extensaoEntrada: string;
}

export const SOLVER_ADAPTERS: SolverAdapterInfo[] = [
  {
    id: 'opensees',
    nome: 'OpenSees / OpenSeesPy',
    categoria: 'FEM / Não Linear',
    licenca: 'Código aberto (UC Berkeley)',
    status: 'adaptador_pronto',
    statusLabel: 'Exportador .tcl pronto · Execução requer backend Python',
    descricao: 'Análise dinâmica, não linearidade geométrica (P-Delta) e física (fibras) para pórticos metálicos e pré-moldados.',
    extensaoEntrada: '.tcl',
  },
  {
    id: 'calculix',
    nome: 'CalculiX (ccx)',
    categoria: 'FEM / Não Linear',
    licenca: 'Código aberto (GPL)',
    status: 'adaptador_pronto',
    statusLabel: 'Exportador .inp pronto · Execução requer backend Linux',
    descricao: 'Elementos finitos tridimensionais para chapas de base, ligações parafusadas, flambagem local e contato.',
    extensaoEntrada: '.inp',
  },
  {
    id: 'openfoam',
    nome: 'OpenFOAM (simpleFoam / k-omega SST)',
    categoria: 'CFD / Aerodinâmica',
    licenca: 'Código aberto (GPL)',
    status: 'adaptador_pronto',
    statusLabel: 'Gerador de caso pronto · Execução requer cluster/Docker',
    descricao: 'Simulação RANS de túnel de vento virtual com perfil logarítmico de camada limite atmosférica e edificações vizinhas.',
    extensaoEntrada: '.foam',
  },
  {
    id: 'abaqus',
    nome: 'Abaqus / LS-DYNA',
    categoria: 'FEM / Não Linear',
    licenca: 'Comercial (externa)',
    status: 'licenca_externa',
    statusLabel: 'Contrato de dados preparado · Licença externa necessária',
    descricao: 'Colapso progressivo explícito, fratura dúctil de fixadores e impacto de detritos gerados pelo vento.',
    extensaoEntrada: '.inp',
  },
  {
    id: 'rwind',
    nome: 'RWIND 3 / ANSYS Fluent',
    categoria: 'CFD / Aerodinâmica',
    licenca: 'Comercial (externa)',
    status: 'licenca_externa',
    statusLabel: 'Interface de importação CSV preparada · Licença externa',
    descricao: 'Importação de campos de pressão nodal (Cp) para sobreposição e comparação crítica frente à ABNT NBR 6123.',
    extensaoEntrada: '.csv',
  },
];

export function generateOpenSeesTcl(property: Property, sim?: SimulationSnapshot): string {
  const est = property.estrutura;
  const h = est.alturaPilaresM;
  const w = est.larguraM;
  const ridge =
    est.tipoCobertura === 'uma_agua'
      ? w * Math.tan((est.inclinacaoGraus * Math.PI) / 180)
      : (w / 2) * Math.tan((est.inclinacaoGraus * Math.PI) / 180);
  const E = est.materialPrincipal.moduloElasticidadeGPa * 1e6; // kPa (kN/m²)
  const qPa = sim ? sim.qPa : 0.613 * property.vento.v0Ms ** 2;
  const esp = est.comprimentoM / Math.max(1, est.numeroPorticos - 1);
  const fLatKN = Number((((qPa * 0.7 * h * esp) / 1000) * property.vento.fatorSegurancaCombinacao).toFixed(2));
  const fLiftKN = Number((((qPa * 0.9 * (w / 2) * esp) / 1000) * property.vento.fatorSegurancaCombinacao).toFixed(2));

  return `# SYGMA WIND DAMAGE — Script OpenSees (Pórtico Típico 2D)
# Imóvel: ${property.nomeEmpreendimento} (${property.municipio}/${property.estado})
# Norma de referência: ${property.vento.norma}
# Hash simulação: ${sim?.hashReprodutibilidade ?? 'RASCUNHO-PRE-SOLVER'}
# AVISO: Revisar propriedades reais de seção (A, I) e engastamento antes da execução.

wipe
model basic -ndm 2 -ndf 3

# Geometria (m)
set H ${h.toFixed(2)}
set W ${w.toFixed(2)}
set Hridge ${(h + ridge).toFixed(2)}

# Nós principais do pórtico
node 1 0.0 0.0
node 2 0.0 $H
node 3 [expr $W/2.0] $Hridge
node 4 $W $H
node 5 $W 0.0

# Condições de contorno (apoios engastados — ajustar para rotulados se aplicável)
fix 1 1 1 1
fix 5 1 1 1

# Propriedades materiais (${est.materialPrincipal.nome})
set E ${E.toFixed(0)} ; # kN/m²
set Acol 0.0076     ; # m² (ajustar conforme perfil ${est.perfilPilar})
set Icol 0.000117   ; # m⁴
set Abm  0.0057     ; # m² (ajustar conforme perfil ${est.perfilViga})
set Ibm  0.000099   ; # m⁴

geomTransf PDelta 1

# Elementos elásticos (substituir por forceBeamColumn p/ não linearidade física)
element elasticBeamColumn 1 1 2 $Acol $E $Icol 1
element elasticBeamColumn 2 2 3 $Abm  $E $Ibm  1
element elasticBeamColumn 3 3 4 $Abm  $E $Ibm  1
element elasticBeamColumn 4 5 4 $Acol $E $Icol 1

# Carregamento de vento de projeto (direção crítica: ${sim?.direcaoCritica ?? 'ENE'})
timeSeries Linear 1
pattern Plain 1 1 {
  load 2 ${fLatKN} 0.0 0.0
  load 3 0.0 ${fLiftKN} 0.0
  load 4 ${(fLatKN * 0.4).toFixed(2)} 0.0 0.0
}

# Configuração do solver
constraints Plain
numberer Plain
system BandGeneral
test NormDispIncr 1.0e-6 20
algorithm Newton
integrator LoadControl 0.1
analysis Static

analyze 10

puts "=== Deslocamento topo nó 2 (m) ==="
puts [nodeDisp 2]
puts "=== Reação base nó 1 (kN, kN, kN.m) ==="
puts [nodeReaction 1]
`;
}

export function generateCalculiXInp(property: Property, sim?: SimulationSnapshot): string {
  const est = property.estrutura;
  const h = est.alturaPilaresM;
  const w = est.larguraM;
  const ridge = (w / 2) * Math.tan((est.inclinacaoGraus * Math.PI) / 180);
  const E = est.materialPrincipal.moduloElasticidadeGPa * 1e3; // MPa
  const nu = est.materialPrincipal.poisson;
  const fLatN = Math.round(((sim?.qPa ?? 800) * 0.7 * h * (est.comprimentoM / Math.max(1, est.numeroPorticos - 1))));

  return `** SYGMA WIND DAMAGE — Entrada CalculiX (.inp)
** Imóvel: ${property.nomeEmpreendimento}
** Norma: ${property.vento.norma} | Hash: ${sim?.hashReprodutibilidade ?? 'PRE-SOLVER'}
*HEADING
SYGMA Wind Damage — Pórtico Principal ${est.templateNome}
*NODE
1, 0.0, 0.0, 0.0
2, 0.0, ${h.toFixed(2)}, 0.0
3, ${(w / 2).toFixed(2)}, ${(h + ridge).toFixed(2)}, 0.0
4, ${w.toFixed(2)}, ${h.toFixed(2)}, 0.0
5, ${w.toFixed(2)}, 0.0, 0.0
*ELEMENT, TYPE=B31, ELSET=PORTICO
1, 1, 2
2, 2, 3
3, 3, 4
4, 5, 4
*MATERIAL, NAME=${est.materialPrincipal.tipo.toUpperCase()}
*ELASTIC
${E.toFixed(1)}, ${nu}
*BEAM SECTION, ELSET=PORTICO, MATERIAL=${est.materialPrincipal.tipo.toUpperCase()}, SECTION=RECT
0.30, 0.45
*BOUNDARY
1, 1, 6, 0.0
5, 1, 6, 0.0
*STEP, NLGEOM
*STATIC
*CLOAD
2, 1, ${fLatN}
4, 1, ${Math.round(fLatN * 0.4)}
*NODE FILE
U, RF
*EL FILE
S, E
*END STEP
`;
}

export function generateOpenFoamCase(property: Property, sim?: SimulationSnapshot): string {
  const est = property.estrutura;
  const vk = sim?.vkMs ?? property.vento.v0Ms;
  const domXMin = -(est.larguraM * 4).toFixed(1);
  const domXMax = (est.larguraM * 10).toFixed(1);
  const domYMin = -(est.comprimentoM * 3).toFixed(1);
  const domYMax = (est.comprimentoM * 3).toFixed(1);
  const domZMax = (est.alturaPilaresM * 5).toFixed(1);

  return `/*--------------------------------*- C++ -*----------------------------------*\\
  SYGMA WIND DAMAGE — Preview de Caso OpenFOAM (simpleFoam / kOmegaSST)
  Imóvel: ${property.nomeEmpreendimento} (${property.municipio}/${property.estado})
  Referência aerodinâmica: Vk = ${vk.toFixed(2)} m/s | Direção: ${sim?.direcaoCritica ?? 'ENE'}
\\*---------------------------------------------------------------------------*/

// 1) system/blockMeshDict (domínio computacional recomendado >= 5H)
convertToMeters 1;
vertices
(
    (${domXMin} ${domYMin} 0)
    (${domXMax} ${domYMin} 0)
    (${domXMax} ${domYMax} 0)
    (${domXMin} ${domYMax} 0)
    (${domXMin} ${domYMin} ${domZMax})
    (${domXMax} ${domYMin} ${domZMax})
    (${domXMax} ${domYMax} ${domZMax})
    (${domXMin} ${domYMax} ${domZMax})
);

// 2) 0/U — Perfil atmosférico (atmBoundaryLayerInletVelocity)
inlet
{
    type            atmBoundaryLayerInletVelocity;
    flowDir         (1 0 0);
    zDir            (0 0 1);
    Uref            ${vk.toFixed(2)};
    Zref            10.0;
    z0              uniform ${property.vento.categoriaRugosidade === 'I' ? '0.005' : property.vento.categoriaRugosidade === 'II' ? '0.02' : property.vento.categoriaRugosidade === 'III' ? '0.10' : property.vento.categoriaRugosidade === 'IV' ? '0.50' : '1.00'};
    zGround         uniform 0.0;
}

// 3) Dimensões da edificação a inserir via snappyHexMesh (building.stl)
// Comprimento L = ${est.comprimentoM} m | Largura W = ${est.larguraM} m | Altura H = ${est.alturaPilaresM} m
`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
