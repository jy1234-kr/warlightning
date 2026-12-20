import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ControlsModalProps {
  onClose: () => void;
}

interface ControlEntry {
  keys: string;
  action: string;
}

interface ControlSection {
  title: string;
  accentClass: string;
  items: ControlEntry[];
}

const CONTROL_SECTIONS: ControlSection[] = [
  {
    title: '비행 조종',
    accentClass: 'text-[#39ff88]',
    items: [
      { keys: 'W / S · ↑ / ↓', action: '기수 상승 / 하강 (피치)' },
      { keys: 'A / D · ← / →', action: '좌 / 우 뱅크 선회 (롤)' },
      { keys: 'Q / E', action: '좌 / 우 방향타 (러더 · 지상 조향)' },
      { keys: '마우스 이동', action: '정밀 기수 조준 (클릭 시 포인터 잠금)' },
      { keys: 'P', action: '상하 피치 반전 전환' },
    ],
  },
  {
    title: '추력 · 공력 · 기체 계통',
    accentClass: 'text-cyan-300',
    items: [
      { keys: 'Shift (유지)', action: '쓰로틀 증가 / 애프터버너 점화' },
      { keys: 'Ctrl (유지)', action: '쓰로틀 감소 / 0% 유지 시 에어브레이크 전개' },
      { keys: 'K', action: '에어브레이크 수동 토글' },
      { keys: 'L', action: '플랩 단계 전환 (0 / 전투 / 착륙)' },
      { keys: 'G', action: '랜딩기어 전개 / 수납' },
      { keys: 'H', action: '수직이착륙(VTOL) 호버링 토글 (지원 기종)' },
      { keys: 'I', action: '비상 연료 투하(Jettison) 토글' },
    ],
  },
  {
    title: '무장 · 표적 · 방어기만',
    accentClass: 'text-amber-300',
    items: [
      { keys: 'Space · 좌클릭', action: '기관포 / 대공포 발사' },
      { keys: 'F · 우클릭', action: '적외선(IR) 공대공 미사일 발사 (폭격기: 폭탄)' },
      { keys: 'R', action: '레이더(BVR) 유도 미사일 발사' },
      { keys: 'B', action: '폭탄 / 공대지(AGM) 무장 투하' },
      { keys: 'T', action: '공중 표적 순환 선택' },
      { keys: 'V', action: '지상 / 해상 전략 표적 순환 선택' },
      { keys: 'X / Z', action: '플레어(IR 기만) / 채프(레이더 기만) 투하' },
    ],
  },
  {
    title: '레이더 · 전자전',
    accentClass: 'text-sky-300',
    items: [
      { keys: 'Y', action: '레이더 모드 전환 (TWS / RWS / STT / GMT)' },
      { keys: 'U', action: '레이더 화면 전환 (B-Scope / PPI)' },
      { keys: '[ / ]', action: '레이더 탐지 표시 거리 축소 / 확대' },
      { keys: 'O', action: '레이더 방사 / 침묵(EMCON) 토글' },
      { keys: 'J', action: '전자전 재밍(ECM) 토글' },
    ],
  },
  {
    title: '아군 편대 지휘',
    accentClass: 'text-emerald-300',
    items: [
      { keys: '1', action: '편대 추종 (Formation Follow)' },
      { keys: '2', action: '지정 표적 공격 (Attack Target)' },
      { keys: '3', action: '지상·해상 타격 (Ground Strike)' },
      { keys: '4', action: '아군 엄호 (Cover Me)' },
      { keys: '5', action: '기지 귀환 (RTB)' },
    ],
  },
  {
    title: '시점 · 전술 화면 · 기타',
    accentClass: 'text-slate-200',
    items: [
      { keys: 'C', action: '시점 전환 (조종석 / 추적 / 전술)' },
      { keys: 'M', action: '전구 전술 지도 열기 / 닫기' },
      { keys: 'Tab (유지)', action: '전황판 및 격추 기록 확인' },
      { keys: 'N', action: '사운드 음소거 토글' },
      { keys: '/ (?) · `', action: '이 조작법 표 열기 / 숨기기 (크롬북 지원)' },
      { keys: 'Esc', action: '열린 창 닫기 / 일시정지' },
    ],
  },
];

export const ControlsModal: React.FC<ControlsModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060d15]/82 p-3 sm:p-5 pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto scroll-touch bg-[#0b1520]/96 border border-[#39ff88]/45 rounded p-3 sm:p-5 font-mono-hud text-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-2.5 mb-3">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#39ff88]" />
            <span className="font-bold text-sm tracking-wider text-slate-100">
              비행 · 전투 조작법 안내
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-slate-100 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>숨기기 [/ · `]</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
          {CONTROL_SECTIONS.map((section) => (
            <div
              key={section.title}
              className="bg-slate-900/75 border border-slate-800 rounded p-2.5 flex flex-col gap-1.5"
            >
              <div className={`text-[11px] font-bold border-b border-slate-800 pb-1 ${section.accentClass}`}>
                {section.title}
              </div>
              <div className="flex flex-col gap-1">
                {section.items.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-3 py-0.5 border-b border-slate-800/40 last:border-b-0"
                  >
                    <kbd className="px-1.5 py-0.5 rounded bg-[#071119] border border-slate-700 text-[#39ff88] font-bold text-[10px] shrink-0 whitespace-nowrap">
                      {item.keys}
                    </kbd>
                    <span className="text-slate-300 text-right leading-snug">{item.action}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
          <span>※ 아군 항공기는 레이더 탐지 거리를 벗어나도 데이터링크(DL)로 레이더·HUD·미니맵에 계속 표시됩니다.</span>
          <span className="text-slate-300">/ (?) · ` · Esc 로 빠르게 숨기기</span>
        </div>
      </div>
    </div>
  );
};
