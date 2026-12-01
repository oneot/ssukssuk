/**
 * 쑥쑥이, the care-service agents at https://ai.ssukssuk.org/, as introduced on /ai/.
 * Names, roles and example requests shown on the page; the colours match the
 * mascots in the app (its public/agent.js), so the faces look the same.
 */
export const APP_URL = 'https://ai.ssukssuk.org/';

export type AgentId = 'log' | 'plan' | 'talk' | 'audit';

export interface Persona {
  /** Tile gradient, top right to bottom left. */
  tile: [string, string];
  /** Jelly radial gradient stops, centre to rim. */
  jelly: [string, string, string, string, string];
  /** Eye gradient (after white) and the soft shadow under each eye. */
  eye: [string, string];
  eyeShadow: string;
  /** Ground shadow under the tile. */
  shadow: string;
}

export interface Agent {
  id: AgentId;
  /** 돌봄 일지 에이전트 */
  name: string;
  /** 돌봄 일지 */
  short: string;
  /** One line on the team card. */
  role: string;
  tasks: string[];
  /** Typed into the app's message box (not sent) when the card's button is used. */
  example: string;
  persona: Persona;
}

export const agents: Agent[] = [
  {
    id: 'log',
    name: '돌봄 일지 에이전트',
    short: '돌봄 일지',
    role: '들려준 이야기를 돌봄 일지·활동기록지 초안으로 정리해요.',
    tasks: ['오늘 활동을 기록지 형식으로', '관찰 메모를 기록지 문체로', '비어 있는 항목 알려 주기'],
    example:
      '오늘 있었던 일을 돌봄 일지로 정리해 줘. 14시부터 16시까지 두 분과 화분 심기를 했어요. 한 분은 손힘이 약해 흙 담기를 도와드렸고, 다른 한 분은 이름표까지 직접 꽂으며 끝까지 집중하셨어요.',
    persona: {
      tile: ['#43B884', '#88D77F'],
      jelly: ['#69D399', '#7DDAA4', '#B0ECC6', '#DCF8E6', '#F6FFF8'],
      eye: ['#EFFCF2', '#CBEFD8'],
      eyeShadow: '#2A9566',
      shadow: '#2C744A',
    },
  },
  {
    id: 'plan',
    name: '활동 계획 에이전트',
    short: '활동 계획',
    role: '요일과 시간만 알려 주면 날짜별 시간표를 짜요.',
    tasks: ['월간·주간 활동 계획서', '공휴일·시간 겹침 미리 확인', '엑셀 파일로 내려받기'],
    example: '다음 달 활동 계획을 세워 줘. 월·수·금 15시부터 17시까지, 요리·미술·신체 활동을 골고루 넣고 싶어요.',
    persona: {
      tile: ['#3F7FF2', '#7CC3FF'],
      jelly: ['#5E9CF7', '#79AEFA', '#ADCFFC', '#DBE9FE', '#F5F9FF'],
      eye: ['#EEF5FF', '#C9DCFB'],
      eyeShadow: '#2E62C4',
      shadow: '#2B4F8F',
    },
  },
  {
    id: 'talk',
    name: '보호자 소통 에이전트',
    short: '보호자 소통',
    role: '보호자께 전할 이야기를 따뜻한 글로 다듬어요.',
    tasks: ['안내 문자·알림장', '월간 가정통신문', '모르는 정보는 빈칸으로'],
    example:
      '보호자께 보낼 안내 문자를 다듬어 줘. 오늘은 화분 심기를 했고 다들 즐겁게 참여했어요. 다음 주 수요일 나들이에는 편한 신발과 물병을 챙겨 주세요.',
    persona: {
      tile: ['#E9578E', '#FF9FB8'],
      jelly: ['#F27BA5', '#F590B5', '#F9BCD2', '#FCDDE9', '#FFF5F9'],
      eye: ['#FFF0F5', '#F6CADB'],
      eyeShadow: '#C2477A',
      shadow: '#8F2F58',
    },
  },
  {
    id: 'audit',
    name: '회계 감사 에이전트',
    short: '회계 감사',
    role: '결제내역과 영수증을 규칙대로 한 줄씩 대조해요.',
    tasks: ['바우처·영수증 엑셀 점검', '어긋난 곳부터 짚어 주기', '감사 준비물 안내'],
    example: '감사를 앞두고 있어요. 결제내역·영수증·기록이 서로 맞는지 미리 점검하려면 무엇을 준비하면 될까요?',
    persona: {
      tile: ['#EE9B1E', '#FFD45C'],
      jelly: ['#F7B53A', '#F9C25A', '#FCDB97', '#FDEDCB', '#FFFAF0'],
      eye: ['#FFF8EC', '#F7DDB0'],
      eyeShadow: '#C27A12',
      shadow: '#8F5A10',
    },
  },
];

export const agentById = Object.fromEntries(agents.map((agent) => [agent.id, agent])) as Record<AgentId, Agent>;

/** Opens the app with this agent chosen and, optionally, an example typed in (the visitor sends it). */
export function appLink(agent?: AgentId, example?: string): string {
  const url = new URL(APP_URL);
  if (agent) url.searchParams.set('agent', agent);
  if (example) url.searchParams.set('q', example);
  return url.href;
}
