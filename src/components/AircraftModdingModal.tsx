import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import {
  Sliders,
  RotateCcw,
  Check,
  Copy,
  Upload,
  X,
  Flame,
  Shield,
  Zap,
  Crosshair,
  Gauge,
  Plane,
  Play,
  Pause,
  Save,
  Fuel,
  Radio,
  FileText,
  Coins,
} from 'lucide-react';
import {
  ALL_AIRCRAFT_CLASSES,
  FLYABLE_AIRCRAFT,
  getAircraftClassMeta,
  getAircraftFlightSpecs,
  getUnitNameKo,
  getUnitShortKo,
  getPilotCredits,
  isAfterburnerCapableUnit,
  calculateModUpgradeCost,
  purchaseAndSaveMod,
  type AircraftClassId,
  type BombKind,
  type CannonWeaponName,
  type MissileKind,
  type TeamId,
  type UnitType,
} from '../shared/protocol';
import {
  REAL_WORLD_SPECS,
  getDefaultGameSpec,
  getMaxPayloadSpec,
  getOverclockedAceSpec,
  isModActiveForUnit,
  loadSavedMod,
  setModActiveForUnit,
  exportModsJson,
  type AircraftModConfig,
} from '../shared/aircraftMods';
import { createUnifiedAircraftRig, type UnifiedAirRig } from '../game/aircraftModels';
import {
  ALL_BOMB_LIST,
  ALL_CANNON_LIST,
  ALL_MISSILE_LIST,
} from '../shared/weaponStats';
import {
  EquippedWeaponDamageSummary,
  WeaponStatsCatalogPanel,
} from './WeaponStatsPanel';

const HEAVY_PREVIEW_UNITS = new Set<UnitType>([
  'B52',
  'B2',
  'B21',
  'B1B',
  'B36',
  'TU160',
  'AC130',
  'C17',
  'C130',
  'E3',
  'KC135',
]);

interface Props {
  initialUnitType?: UnitType;
  team?: TeamId;
  onClose: () => void;
  onApplySortieMod?: (mod: AircraftModConfig) => void;
}

const CANNON_OPTIONS = ALL_CANNON_LIST;
const IR_MISSILE_OPTIONS = ALL_MISSILE_LIST.filter(
  (m) => m.category === 'IR' || m.category === 'SAM_SHORAD',
);
const RADAR_MISSILE_OPTIONS = ALL_MISSILE_LIST.filter(
  (m) => m.category === 'BVR' || m.category === 'SAM_LONG',
);
const BOMB_OPTIONS = ALL_BOMB_LIST;

export const AircraftModdingModal: React.FC<Props> = ({
  initialUnitType = 'F15C',
  team = 'BLUE',
  onClose,
  onApplySortieMod,
}) => {
  const [selectedUnit, setSelectedUnit] = useState<UnitType>(initialUnitType);
  const [selectedClassTab, setSelectedClassTab] = useState<AircraftClassId | 'ALL'>('ALL');
  const [previewTeam, setPreviewTeam] = useState<TeamId>(team);
  const [activeTab, setActiveTab] = useState<'FLIGHT' | 'WEAPONS' | 'STATS' | 'AVIONICS'>('FLIGHT');

  // Mod config & pilot economy state
  const [credits, setCredits] = useState<number>(() => getPilotCredits());
  const [modConfig, setModConfig] = useState<AircraftModConfig>(() => {
    return loadSavedMod(initialUnitType) || getDefaultGameSpec(initialUnitType);
  });

  const [isModActive, setIsModActive] = useState<boolean>(() => isModActiveForUnit(initialUnitType));
  const [notice, setNotice] = useState<string | null>(null);

  const costBreakdown = useMemo(
    () => calculateModUpgradeCost(selectedUnit, modConfig),
    [selectedUnit, modConfig, credits, isModActive],
  );

  // 3D Viewport Controls state
  const [testThrottle, setTestThrottle] = useState(0.85);
  const [testAfterburner, setTestAfterburner] = useState(false);
  const [testWingSweep, setTestWingSweep] = useState(0.0);
  const [testGearDown, setTestGearDown] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonContent, setJsonContent] = useState('');

  // Three.js Mount references
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const rigRef = useRef<UnifiedAirRig | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const livePreviewRef = useRef({
    testThrottle: 0.85,
    testAfterburner: false,
    testWingSweep: 0.0,
    testGearDown: true,
    autoRotate: true,
    totalMissiles: 6,
    maxBombs: 0,
  });

  const hasAfterburner = isAfterburnerCapableUnit(selectedUnit);

  useEffect(() => {
    livePreviewRef.current = {
      testThrottle,
      testAfterburner: hasAfterburner && testAfterburner,
      testWingSweep,
      testGearDown,
      autoRotate,
      totalMissiles: (modConfig.maxIrMissiles || 0) + (modConfig.maxRadarMissiles || 0),
      maxBombs: modConfig.maxBombs || 0,
    };
  }, [hasAfterburner, testThrottle, testAfterburner, testWingSweep, testGearDown, autoRotate, modConfig.maxIrMissiles, modConfig.maxRadarMissiles, modConfig.maxBombs]);

  // Camera Orbit state
  const orbitState = useRef({
    theta: Math.PI * 0.35,
    phi: Math.PI * 0.28,
    radius: 26,
    target: new THREE.Vector3(0, 0.4, 0),
    isDragging: false,
    isPanning: false,
    lastX: 0,
    lastY: 0,
  });

  // When selected aircraft changes, load its saved/default mod
  useEffect(() => {
    const saved = loadSavedMod(selectedUnit);
    setModConfig(saved || getDefaultGameSpec(selectedUnit));
    setIsModActive(isModActiveForUnit(selectedUnit));
    setCredits(getPilotCredits());
    setTestWingSweep(0);
    setTestAfterburner(false);

    // Adjust camera radius based on aircraft size
    const isHeavy = HEAVY_PREVIEW_UNITS.has(selectedUnit);
    orbitState.current.radius = isHeavy ? 48 : selectedUnit === 'SR71' ? 28 : 22;
  }, [selectedUnit]);

  // Notice timeout
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  // Initialize Three.js viewport
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 480;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07111c);
    scene.fog = new THREE.FogExp2(0x07111c, 0.012);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 300);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.replaceChildren(renderer.domElement);
    rendererRef.current = renderer;

    // Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xd4e4ff, 1.4);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfffaed, 2.8);
    sunLight.position.set(24, 40, 20);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.8);
    rimLight.position.set(-20, 15, -24);
    scene.add(rimLight);

    const underGlow = new THREE.DirectionalLight(0x0ea5e9, 0.65);
    underGlow.position.set(0, -10, 0);
    scene.add(underGlow);

    // Circular Hangar Turntable Platform & Floor Grid
    const gridHelper = new THREE.GridHelper(90, 45, 0x38bdf8, 0x1e293b);
    gridHelper.position.y = -1.55;
    scene.add(gridHelper);

    const discGeo = new THREE.CylinderGeometry(18, 18.2, 0.2, 48);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x0f1c2b,
      roughness: 0.55,
      metalness: 0.6,
    });
    const turntable = new THREE.Mesh(discGeo, discMat);
    turntable.position.y = -1.65;
    scene.add(turntable);

    // Ring perimeter indicator
    const ringGeo = new THREE.RingGeometry(17.8, 18.1, 64);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = -1.54;
    scene.add(ringMesh);

    // Animation loop
    let lastTime = performance.now();
    const renderLoop = (time: number) => {
      animFrameRef.current = requestAnimationFrame(renderLoop);
      const dt = Math.min(0.1, (time - lastTime) / 1000);
      lastTime = time;

      const live = livePreviewRef.current;
      const orbit = orbitState.current;
      if (live.autoRotate && !orbit.isDragging && !orbit.isPanning) {
        orbit.theta += 0.28 * dt;
      }

      // Update camera position from spherical coordinates
      const cx = orbit.target.x + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta);
      const cy = orbit.target.y + orbit.radius * Math.cos(orbit.phi);
      const cz = orbit.target.z + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta);
      camera.position.set(cx, cy, cz);
      camera.lookAt(orbit.target);

      // Animate 3D Aircraft Rig
      if (rigRef.current) {
        rigRef.current.update({
          throttle: live.testThrottle,
          afterburner: live.testAfterburner,
          pitchInput: 0,
          rollInput: 0,
          yawInput: 0,
          missilesRemaining: live.totalMissiles,
          bombsRemaining: live.maxBombs,
          firingCannon: false,
          time: time * 0.001,
          isCockpitView: false,
          gearAmount: live.testGearDown ? 1.0 : 0.0,
          vtolHover: false,
          wingSweep: live.testWingSweep,
        });
      }

      renderer.render(scene, camera);
    };

    animFrameRef.current = requestAnimationFrame(renderLoop);

    // Resize Handler
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (rigRef.current) rigRef.current.dispose();
      renderer.dispose();
      discGeo.dispose();
      discMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    };
  }, []);

  // Rebuild 3D Model Rig when aircraft or team livery changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
      rigRef.current = null;
    }

    try {
      const rig = createUnifiedAircraftRig(
        selectedUnit,
        previewTeam,
        false,
        4,
        null,
        null,
        false, // full high detail mesh without lod pop
        true,
      );
      rig.root.position.set(0, 0, 0);
      scene.add(rig.root);
      rigRef.current = rig;
    } catch (err) {
      console.warn('Failed to construct aircraft rig for preview:', err);
    }
  }, [selectedUnit, previewTeam]);

  // Pointer Orbit Listeners
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    orbitState.current.isDragging = e.button === 0;
    orbitState.current.isPanning = e.button === 2;
    orbitState.current.lastX = e.clientX;
    orbitState.current.lastY = e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const orbit = orbitState.current;
    if (!orbit.isDragging && !orbit.isPanning) return;

    const dx = e.clientX - orbit.lastX;
    const dy = e.clientY - orbit.lastY;
    orbit.lastX = e.clientX;
    orbit.lastY = e.clientY;

    if (orbit.isDragging) {
      orbit.theta -= dx * 0.008;
      orbit.phi = Math.max(0.12, Math.min(Math.PI * 0.48, orbit.phi - dy * 0.008));
    } else if (orbit.isPanning) {
      orbit.target.y = Math.max(-1, Math.min(8, orbit.target.y + dy * 0.02));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    orbitState.current.isDragging = false;
    orbitState.current.isPanning = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const orbit = orbitState.current;
    const isHeavy = HEAVY_PREVIEW_UNITS.has(selectedUnit);
    const minR = isHeavy ? 22 : 10;
    const maxR = isHeavy ? 95 : 58;
    orbit.radius = Math.max(minR, Math.min(maxR, orbit.radius + e.deltaY * 0.025));
  };

  // Preset Handlers (preview in draft, charged on purchase/save)
  const applyPreset = (type: 'AUTHENTIC' | 'DEFAULT' | 'ACE' | 'MAX_PAYLOAD') => {
    let newMod: AircraftModConfig;
    let label = '';
    if (type === 'AUTHENTIC') {
      newMod = { ...REAL_WORLD_SPECS[selectedUnit], isCustom: true };
      label = '실기 실전 사양 불러옴';
    } else if (type === 'DEFAULT') {
      newMod = { ...getDefaultGameSpec(selectedUnit), isCustom: false };
      label = '기본 밸런스 사양 불러옴';
    } else if (type === 'ACE') {
      newMod = { ...getOverclockedAceSpec(selectedUnit), isCustom: true };
      label = '에이스 오버클럭 사양 불러옴';
    } else {
      newMod = { ...getMaxPayloadSpec(selectedUnit), isCustom: true };
      label = '최대 무장 폭장 사양 불러옴';
    }

    setModConfig(newMod);
    const previewCost = calculateModUpgradeCost(selectedUnit, newMod).totalCost;
    if (previewCost === 0) {
      setNotice(`${label} (추가 비용 없음)`);
    } else {
      setNotice(`${label} — 업그레이드 비용 ${previewCost.toLocaleString()} CR`);
    }
  };

  const handleSave = () => {
    const updated = { ...modConfig, isCustom: true };
    const res = purchaseAndSaveMod(updated);
    if (!res.ok) {
      setNotice(res.reason || '전투 자금(CR)이 부족합니다.');
      return;
    }
    setCredits(res.remainingCredits);
    setModConfig(updated);
    setNotice(
      res.cost > 0
        ? `${getUnitNameKo(selectedUnit)} 업그레이드 완료 (-${res.cost.toLocaleString()} CR)`
        : `${getUnitNameKo(selectedUnit)} 사양이 저장되었습니다.`,
    );
  };

  const handleToggleApplySortie = () => {
    const nextState = !isModActive;
    if (nextState) {
      const updated = { ...modConfig, isCustom: true };
      const res = purchaseAndSaveMod(updated);
      if (!res.ok) {
        setNotice(res.reason || '전투 자금(CR)이 부족하여 출격 적용할 수 없습니다.');
        return;
      }
      setCredits(res.remainingCredits);
      setModConfig(updated);
      setIsModActive(true);
      setModActiveForUnit(selectedUnit, true);
      onApplySortieMod?.(updated);
      setNotice(
        res.cost > 0
          ? `[${getUnitNameKo(selectedUnit)}] -${res.cost.toLocaleString()} CR 결제 후 실전 출격 적용!`
          : `[${getUnitNameKo(selectedUnit)}] 실제 출격에 모딩 사양이 적용됩니다.`,
      );
    } else {
      setIsModActive(false);
      setModActiveForUnit(selectedUnit, false);
      setNotice(`[${getUnitNameKo(selectedUnit)}] 기본 사양으로 출격합니다.`);
    }
  };

  const handleExportJson = () => {
    const json = exportModsJson();
    setJsonContent(json);
    setJsonModalOpen(true);
  };

  const handleImportJson = (text: string) => {
    try {
      const parsed = JSON.parse(text) as Record<string, Partial<AircraftModConfig>> | Partial<AircraftModConfig>;
      const entry =
        parsed && typeof parsed === 'object' && 'unitType' in parsed
          ? (parsed as Partial<AircraftModConfig>)
          : (parsed as Record<string, Partial<AircraftModConfig>>)?.[selectedUnit];
      if (!entry || typeof entry !== 'object') {
        setNotice(`현재 선택 기체(${selectedUnit})의 유효한 JSON 데이터를 찾지 못했습니다.`);
        return;
      }
      const draft: AircraftModConfig = {
        ...getDefaultGameSpec(selectedUnit),
        ...entry,
        unitType: selectedUnit,
        isCustom: true,
      };
      setModConfig(draft);
      const previewCost = calculateModUpgradeCost(selectedUnit, draft).totalCost;
      setNotice(
        previewCost > 0
          ? `프리셋 불러옴 — 하단 저장 시 ${previewCost.toLocaleString()} CR 차감`
          : '모딩 프리셋을 불러왔습니다.',
      );
      setJsonModalOpen(false);
    } catch {
      setNotice('유효하지 않은 JSON 데이터입니다.');
    }
  };

  // Aircraft specs info
  const defaultFlight = useMemo(() => getAircraftFlightSpecs(selectedUnit), [selectedUnit]);
  const isSwingWing = Boolean(defaultFlight.swingWing);

  // Filtered aircraft list (includes AA_VEHICLE when ALL or GROUND_AA is selected)
  const filteredAircraft = useMemo(() => {
    const allUnits: UnitType[] = [...FLYABLE_AIRCRAFT, 'AA_VEHICLE'];
    if (selectedClassTab === 'ALL') return allUnits;
    return allUnits.filter(
      (u) => getAircraftFlightSpecs(u).aircraftClass === selectedClassTab,
    );
  }, [selectedClassTab]);

  return (
    <div className="fixed inset-0 h-[100dvh] z-50 bg-[#070d14]/96 flex flex-col md:flex-row overflow-hidden font-mono-hud text-slate-100 select-none">
      {/* 3D Viewport (Left Area) */}
      <div className="relative flex-1 h-[40dvh] md:h-full bg-gradient-to-b from-[#0a1420] via-[#08101a] to-[#04080e] overflow-hidden flex flex-col">
        {/* Three.js Canvas Container */}
        <div
          ref={canvasMountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing outline-none touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onContextMenu={(e) => e.preventDefault()}
          onWheel={handleWheel}
        />

        {/* Viewport Top Overlay Header */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <div className="flex items-center gap-2 pointer-events-auto">
            <div className="bg-[#0b1622]/90 border border-cyan-500/40 rounded px-3 py-1.5 backdrop-blur-md shadow-lg">
              <div className="text-[10px] text-cyan-400 font-bold tracking-widest uppercase">
                3D HIGH-FIDELITY SKUNKWORKS
              </div>
              <div className="text-sm font-black text-slate-100 tracking-wider flex items-center gap-1.5">
                <Plane className="w-4 h-4 text-cyan-400" />
                {getUnitNameKo(selectedUnit)}
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 ml-1">
                  {selectedUnit}
                </span>
              </div>
            </div>

            {isModActive && (
              <div className="bg-emerald-950/90 border border-emerald-500/70 text-emerald-300 text-xs px-2.5 py-1.5 rounded flex items-center gap-1.5 font-bold shadow-lg">
                <Check className="w-3.5 h-3.5" />
                <span>실전 출격 적용 중</span>
              </div>
            )}
          </div>

          {/* Viewport Action Buttons */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => setAutoRotate(!autoRotate)}
              title="자동 턴테이블 회전"
              className={`p-2 rounded border backdrop-blur-md transition-colors ${
                autoRotate
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                  : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {autoRotate ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                orbitState.current.theta = Math.PI * 0.35;
                orbitState.current.phi = Math.PI * 0.28;
                orbitState.current.target.set(0, 0.4, 0);
                const isHeavy = HEAVY_PREVIEW_UNITS.has(selectedUnit);
                orbitState.current.radius = isHeavy ? 48 : selectedUnit === 'SR71' ? 28 : 22;
              }}
              title="카메라 리셋"
              className="p-2 rounded border bg-slate-900/80 border-slate-700 text-slate-400 hover:text-slate-200 backdrop-blur-md transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setPreviewTeam(previewTeam === 'BLUE' ? 'RED' : 'BLUE')}
              title="도색 위장 변경 (BLUE / RED)"
              className="px-2.5 py-1.5 rounded border bg-slate-900/80 border-slate-700 text-xs font-bold backdrop-blur-md hover:border-slate-500 transition-colors flex items-center gap-1.5"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${previewTeam === 'BLUE' ? 'bg-sky-400' : 'bg-rose-500'}`}
              />
              <span>{previewTeam === 'BLUE' ? 'BLUE 공군' : 'RED 가상적기'}</span>
            </button>
          </div>
        </div>

        {/* Viewport Bottom Live Test Controls */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          {/* Interactive Rig Test Toggles */}
          <div className="flex flex-wrap items-center gap-2 pointer-events-auto bg-[#09121d]/90 border border-slate-700/80 backdrop-blur-md px-3 py-1.5 rounded-lg shadow-xl text-xs">
            {hasAfterburner ? (
              <button
                type="button"
                onClick={() => setTestAfterburner(!testAfterburner)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded border font-bold transition-all ${
                  testAfterburner
                    ? 'bg-amber-500/25 border-amber-400 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.4)]'
                    : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>애프터버너 점화 {testAfterburner ? 'ON' : 'OFF'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded border bg-slate-900/70 border-slate-800 text-slate-400 font-bold">
                <span>비후연기 엔진 (터보프롭/아음속)</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setTestGearDown(!testGearDown)}
              className={`px-2.5 py-1 rounded border font-bold transition-colors ${
                testGearDown
                  ? 'bg-cyan-950/70 border-cyan-500/60 text-cyan-300'
                  : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              랜딩기어 {testGearDown ? '다운 (전개)' : '업 (수납)'}
            </button>

            {isSwingWing && (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-700">
                <span className="text-[11px] text-amber-300 font-bold">가변익 각도</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={testWingSweep}
                  onChange={(e) => setTestWingSweep(parseFloat(e.target.value))}
                  className="w-24 accent-amber-400 cursor-pointer"
                />
                <span className="text-[10px] text-slate-400 w-8">{Math.round(testWingSweep * 100)}%</span>
              </div>
            )}
          </div>

          {/* Mouse Orbit hint */}
          <div className="text-[10px] text-slate-400 bg-slate-900/80 px-2.5 py-1 rounded border border-slate-800 backdrop-blur-md">
            좌클릭 드래그: 360° 궤도 회전 · 휠: 확대/축소 · 우클릭: 상하 시점 이동
          </div>
        </div>

        {/* Transient Notice Toast */}
        {notice && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-cyan-950/95 border border-cyan-400 text-cyan-200 px-4 py-2 rounded-lg text-xs font-bold tracking-wider shadow-2xl flex items-center gap-2 animate-in fade-in zoom-in duration-150">
            <Check className="w-4 h-4 text-cyan-300 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* Modding Console (Right Area) */}
      <div className="w-full md:w-[500px] lg:w-[580px] h-[56vh] md:h-full flex flex-col border-t md:border-t-0 md:border-l border-cyan-900/50 bg-[#09131e]/98 backdrop-blur-xl overflow-hidden shrink-0">
        {/* Header */}
        <div className="px-4 py-3 border-b border-cyan-900/40 flex items-center justify-between gap-2 bg-[#0b1725] shrink-0">
          <div>
            <div className="text-xs text-cyan-400 font-bold tracking-widest flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" />
              AIRCRAFT MODDING & REAL-WORLD TUNING
            </div>
            <div className="text-base font-black text-slate-100 tracking-wider">
              기체 실기 사양 및 무장 모딩 스튜디오
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-2.5 py-1 rounded-lg border border-amber-500/50 bg-amber-950/60 text-right tabular-nums">
              <div className="text-[9px] text-amber-300/90 flex items-center justify-end gap-1">
                <Coins className="w-3 h-3" />
                <span>보유 전투 자금</span>
              </div>
              <div className="text-xs font-black text-amber-200">{credits.toLocaleString()} CR</div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Aircraft Selector Carousel */}
        <div className="p-3 border-b border-cyan-900/30 bg-[#070f18] shrink-0">
          <div className="text-[11px] font-bold text-slate-400 mb-1.5 flex items-center justify-between">
            <span>대상 항공기 선택 (총 {FLYABLE_AIRCRAFT.length}종)</span>
            <span className="text-cyan-400 text-[10px]">
              {getAircraftClassMeta(getAircraftFlightSpecs(selectedUnit).aircraftClass).labelKo}
            </span>
          </div>

          {/* Class Filters */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 mb-2 scrollbar-none text-[10px]">
            <button
              type="button"
              onClick={() => setSelectedClassTab('ALL')}
              className={`px-2 py-0.5 rounded border transition-colors whitespace-nowrap ${
                selectedClassTab === 'ALL'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-bold'
                  : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              전체 기체
            </button>
            {ALL_AIRCRAFT_CLASSES.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setSelectedClassTab(cls)}
                className={`px-2 py-0.5 rounded border transition-colors whitespace-nowrap ${
                  selectedClassTab === cls
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-bold'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {getAircraftClassMeta(cls).labelKo}
              </button>
            ))}
          </div>

          {/* Aircraft Buttons Grid */}
          <div className="flex gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin scrollbar-thumb-slate-700">
            {filteredAircraft.map((u) => {
              const isSelected = selectedUnit === u;
              const hasModActive = isModActiveForUnit(u);
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => setSelectedUnit(u)}
                  className={`px-2.5 py-1.5 rounded-lg border text-left shrink-0 transition-all ${
                    isSelected
                      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow-[0_0_10px_rgba(6,182,212,0.3)]'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black tracking-wider">{u}</span>
                    {hasModActive && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate max-w-[85px]">{getUnitShortKo(u)}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 1-Click Spec Presets Bar */}
        <div className="px-3 py-2 bg-[#08121c] border-b border-cyan-900/30 flex items-center justify-between gap-1.5 shrink-0">
          <span className="text-[11px] font-bold text-slate-400 shrink-0">원클릭 프리셋:</span>
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => applyPreset('AUTHENTIC')}
              className="px-2.5 py-1 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-bold transition-all whitespace-nowrap shadow-sm"
              title="Jane's 연감 및 미 국방부/수호이 비행교범 기준 실기 실제 사양"
            >
              ★ 실기 실전 사양
            </button>
            <button
              type="button"
              onClick={() => applyPreset('DEFAULT')}
              className="px-2 py-1 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors whitespace-nowrap"
            >
              게임 기본 밸런스
            </button>
            <button
              type="button"
              onClick={() => applyPreset('ACE')}
              className="px-2 py-1 rounded border border-purple-500/40 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 text-xs font-bold transition-colors whitespace-nowrap"
            >
              에이스 오버클럭
            </button>
            <button
              type="button"
              onClick={() => applyPreset('MAX_PAYLOAD')}
              className="px-2 py-1 rounded border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-bold transition-colors whitespace-nowrap"
            >
              최대 무장 폭장
            </button>
          </div>
        </div>

        {/* Parameter Category Tabs */}
        <div className="flex border-b border-cyan-900/40 bg-[#091420] shrink-0 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('FLIGHT')}
            className={`flex-1 py-2 text-center border-b-2 transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'FLIGHT'
                ? 'border-cyan-400 text-cyan-300 bg-cyan-950/30'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            비행/엔진
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('WEAPONS')}
            className={`flex-1 py-2 text-center border-b-2 transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'WEAPONS'
                ? 'border-cyan-400 text-cyan-300 bg-cyan-950/30'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            무장/데미지
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('STATS')}
            className={`flex-1 py-2 text-center border-b-2 transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'STATS'
                ? 'border-amber-400 text-amber-300 bg-amber-950/25'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            무장 도감
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('AVIONICS')}
            className={`flex-1 py-2 text-center border-b-2 transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'AVIONICS'
                ? 'border-cyan-400 text-cyan-300 bg-cyan-950/30'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            레이더/연료
          </button>
        </div>

        {/* Parameters Form Scroll Area */}
        <div className="flex-1 overflow-y-auto scroll-touch p-3 sm:p-4 space-y-4 text-xs font-mono-hud scrollbar-thin scrollbar-thumb-slate-700">
          {/* TAB 1: FLIGHT & ENGINE DYNAMICS */}
          {activeTab === 'FLIGHT' && (
            <div className="space-y-4">
              <div className="bg-[#0c1826] border border-cyan-900/40 rounded-lg p-3 space-y-3">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5 border-b border-cyan-900/30 pb-1.5">
                  <Gauge className="w-4 h-4 text-cyan-400" />
                  속도 및 가속 제원 (Speed & Acceleration)
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 block mb-1">
                      {hasAfterburner ? '최고 속도 (버너 가동)' : '최고 속도 (최대 추력)'}
                      <span className="text-slate-500 ml-1">
                        ({Math.round(modConfig.burnerSpeed * 3.6)} km/h · Mach{' '}
                        {(modConfig.burnerSpeed / 340).toFixed(2)})
                      </span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="240"
                        max="850"
                        step="10"
                        value={modConfig.burnerSpeed}
                        onChange={(e) =>
                          setModConfig({
                            ...modConfig,
                            burnerSpeed: parseInt(e.target.value, 10),
                            maxSpeed: Math.max(modConfig.maxSpeed, parseInt(e.target.value, 10) + 40),
                          })
                        }
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-14 text-right font-bold text-cyan-300">{modConfig.burnerSpeed} m/s</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">
                      순항 속도 (밀리터리 드라이)
                      <span className="text-slate-500 ml-1">({Math.round(modConfig.cruiseSpeed * 3.6)} km/h)</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="160"
                        max="480"
                        step="10"
                        value={modConfig.cruiseSpeed}
                        onChange={(e) =>
                          setModConfig({
                            ...modConfig,
                            cruiseSpeed: parseInt(e.target.value, 10),
                          })
                        }
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-14 text-right font-bold text-cyan-300">{modConfig.cruiseSpeed} m/s</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">
                      실속 한계 속도 (Stall Limit)
                      <span className="text-slate-500 ml-1">({Math.round(modConfig.minSpeed * 3.6)} km/h)</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="45"
                        max="120"
                        step="2"
                        value={modConfig.minSpeed}
                        onChange={(e) =>
                          setModConfig({
                            ...modConfig,
                            minSpeed: parseInt(e.target.value, 10),
                          })
                        }
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-14 text-right font-bold text-cyan-300">{modConfig.minSpeed} m/s</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">가속력 배율 (TWR Thrust-to-Weight)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="0.5"
                        max="2.5"
                        step="0.05"
                        value={modConfig.accelRate}
                        onChange={(e) =>
                          setModConfig({
                            ...modConfig,
                            accelRate: parseFloat(e.target.value),
                          })
                        }
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-14 text-right font-bold text-cyan-300">{modConfig.accelRate.toFixed(2)}x</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#0c1826] border border-cyan-900/40 rounded-lg p-3 space-y-3">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5 border-b border-cyan-900/30 pb-1.5">
                  <Shield className="w-4 h-4 text-cyan-400" />
                  내구도 및 허용 G-한계 (Airframe Durability & G-Limits)
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 block mb-1">기체 최대 내구도 (Airframe HP)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="60"
                        max="500"
                        step="10"
                        value={modConfig.maxHp}
                        onChange={(e) =>
                          setModConfig({
                            ...modConfig,
                            maxHp: parseInt(e.target.value, 10),
                          })
                        }
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-14 text-right font-bold text-cyan-300">{modConfig.maxHp} HP</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">상승률 배율 (Climb Rate Factor)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="0.5"
                        max="2.5"
                        step="0.05"
                        value={modConfig.climbRate}
                        onChange={(e) =>
                          setModConfig({
                            ...modConfig,
                            climbRate: parseFloat(e.target.value),
                          })
                        }
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-14 text-right font-bold text-cyan-300">{modConfig.climbRate.toFixed(2)}x</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">최대 양성 G한계 (Max Positive G)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="4.0"
                        max="13.0"
                        step="0.5"
                        value={modConfig.maxPosG}
                        onChange={(e) =>
                          setModConfig({
                            ...modConfig,
                            maxPosG: parseFloat(e.target.value),
                          })
                        }
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-14 text-right font-bold text-cyan-300">+{modConfig.maxPosG.toFixed(1)} G</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">최대 음성 G한계 (Max Negative G)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="-6.0"
                        max="-1.5"
                        step="0.5"
                        value={modConfig.maxNegG}
                        onChange={(e) =>
                          setModConfig({
                            ...modConfig,
                            maxNegG: parseFloat(e.target.value),
                          })
                        }
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-14 text-right font-bold text-cyan-300">{modConfig.maxNegG.toFixed(1)} G</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#0c1826] border border-cyan-900/40 rounded-lg p-3 space-y-3">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5 border-b border-cyan-900/30 pb-1.5">
                  <Zap className="w-4 h-4 text-cyan-400" />
                  기동성 및 각축 회전율 (Turn & Angular Rates)
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-slate-400 block mb-1">피치율 (Pitch)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min="1.0"
                        max="4.5"
                        step="0.1"
                        value={modConfig.pitchRate}
                        onChange={(e) => setModConfig({ ...modConfig, pitchRate: parseFloat(e.target.value) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-cyan-300 w-10 text-right">
                        {modConfig.pitchRate.toFixed(1)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">롤율 (Roll)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min="1.0"
                        max="6.0"
                        step="0.1"
                        value={modConfig.rollRate}
                        onChange={(e) => setModConfig({ ...modConfig, rollRate: parseFloat(e.target.value) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-cyan-300 w-10 text-right">
                        {modConfig.rollRate.toFixed(1)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">요율 (Yaw)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min="0.4"
                        max="2.5"
                        step="0.1"
                        value={modConfig.yawRate}
                        onChange={(e) => setModConfig({ ...modConfig, yawRate: parseFloat(e.target.value) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-cyan-300 w-10 text-right">
                        {modConfig.yawRate.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WEAPONS & PAYLOAD */}
          {activeTab === 'WEAPONS' && (
            <div className="space-y-4">
              <EquippedWeaponDamageSummary modConfig={modConfig} />

              {/* Cannon & AA Gun Model & Ammo */}
              <div className="bg-[#0c1826] border border-cyan-900/40 rounded-lg p-3 space-y-3">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5 border-b border-cyan-900/30 pb-1.5">
                  <Crosshair className="w-4 h-4 text-cyan-400" />
                  주무장 기관포 / 대공포 ({CANNON_OPTIONS.length}종)
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                    {CANNON_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setModConfig({ ...modConfig, cannonWeapon: opt.id as CannonWeaponName })}
                        className={`p-2 rounded border text-left transition-colors cursor-pointer ${
                          modConfig.cannonWeapon === opt.id
                            ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                            : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-[11px] truncate">{opt.labelKo}</span>
                          <span className="text-[9px] px-1 rounded bg-slate-950/70 text-amber-300 shrink-0">
                            {opt.category === 'AA' ? '대공' : opt.category === 'DUAL' ? '다목적' : '항공'}
                          </span>
                        </div>
                        <div className="text-[9.5px] text-slate-300 mt-0.5 tabular-nums">
                          대공 <b className="text-amber-300">{opt.playerDamage}</b> · 지갑{' '}
                          <b className="text-emerald-300">{opt.vehicleDamage}</b> · 시설{' '}
                          <b className="text-rose-300">{opt.facilityDamage}</b> · {opt.muzzleVelocity}m/s
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="pt-2">
                    <label className="text-slate-400 block mb-1">기관포 탑재 탄약수 (Rounds)</label>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="0"
                        max="2400"
                        step="50"
                        value={modConfig.cannonRounds}
                        onChange={(e) => setModConfig({ ...modConfig, cannonRounds: parseInt(e.target.value, 10) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-20 text-right font-bold text-cyan-300">{modConfig.cannonRounds} 발</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Air-to-Air & Surface-to-Air Missiles */}
              <div className="bg-[#0c1826] border border-cyan-900/40 rounded-lg p-3 space-y-3">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5 border-b border-cyan-900/30 pb-1.5">
                  <Flame className="w-4 h-4 text-cyan-400" />
                  미사일 무장 (IR · BVR · 지대공 SAM)
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-slate-400 block mb-1.5">
                      단거리 열추적 / 근거리 SAM ({IR_MISSILE_OPTIONS.length}종)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 mb-2 max-h-48 overflow-y-auto pr-1">
                      {IR_MISSILE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setModConfig({ ...modConfig, irMissileKind: opt.id as MissileKind })}
                          className={`p-1.5 rounded border text-left transition-colors cursor-pointer ${
                            modConfig.irMissileKind === opt.id
                              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                              : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-[10.5px] truncate">{opt.labelKo}</span>
                            <span className="text-[8.5px] text-amber-300 shrink-0">
                              {opt.category === 'SAM_SHORAD' ? 'SAM' : 'IR'}
                            </span>
                          </div>
                          <div className="text-[9px] text-slate-400 tabular-nums">
                            피해 <b className="text-rose-300">{opt.damage}</b> · 속도 {opt.maxSpeed} · {opt.rangeKmLabel}
                          </div>
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-400">장착 수량:</span>
                      <input
                        type="range"
                        min="0"
                        max="12"
                        step="1"
                        value={modConfig.maxIrMissiles}
                        onChange={(e) => setModConfig({ ...modConfig, maxIrMissiles: parseInt(e.target.value, 10) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-12 text-right font-bold text-cyan-300">{modConfig.maxIrMissiles} 발</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-cyan-900/30">
                    <label className="text-slate-400 block mb-1.5">
                      중·장거리 레이더 BVR / 장거리 SAM ({RADAR_MISSILE_OPTIONS.length}종)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 mb-2 max-h-52 overflow-y-auto pr-1">
                      <button
                        type="button"
                        onClick={() =>
                          setModConfig({
                            ...modConfig,
                            radarMissileKind: null,
                            maxRadarMissiles: 0,
                          })
                        }
                        className={`p-1.5 rounded border text-left transition-colors cursor-pointer ${
                          !modConfig.radarMissileKind
                            ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100 font-bold'
                            : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <div className="text-[10.5px]">미탑재 (None)</div>
                        <div className="text-[9px] text-slate-500">레이더 미사일 미장착</div>
                      </button>
                      {RADAR_MISSILE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setModConfig({
                              ...modConfig,
                              radarMissileKind: opt.id as MissileKind,
                              maxRadarMissiles: Math.max(modConfig.maxRadarMissiles, 2),
                            })
                          }
                          className={`p-1.5 rounded border text-left transition-colors cursor-pointer ${
                            modConfig.radarMissileKind === opt.id
                              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                              : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-[10.5px] truncate">{opt.labelKo}</span>
                            <span className="text-[8.5px] text-rose-300 shrink-0">
                              {opt.category === 'SAM_LONG' ? 'SAM' : 'BVR'}
                            </span>
                          </div>
                          <div className="text-[9px] text-slate-400 tabular-nums">
                            피해 <b className="text-rose-300">{opt.damage}</b> · 속도 {opt.maxSpeed} · {opt.rangeKmLabel}
                          </div>
                        </button>
                      ))}
                    </div>
                    {modConfig.radarMissileKind && (
                      <div className="flex items-center gap-3">
                        <span className="text-slate-400">장착 수량:</span>
                        <input
                          type="range"
                          min="0"
                          max="12"
                          step="1"
                          value={modConfig.maxRadarMissiles}
                          onChange={(e) =>
                            setModConfig({ ...modConfig, maxRadarMissiles: parseInt(e.target.value, 10) })
                          }
                          className="flex-1 accent-cyan-400 cursor-pointer"
                        />
                        <span className="w-12 text-right font-bold text-cyan-300">{modConfig.maxRadarMissiles} 발</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Air-to-Ground Bombs, ATGMs, Rockets & Cruise */}
              <div className="bg-[#0c1826] border border-cyan-900/40 rounded-lg p-3 space-y-3">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5 border-b border-cyan-900/30 pb-1.5">
                  <Shield className="w-4 h-4 text-cyan-400" />
                  공대지 폭탄 · ATGM · 로켓 · 순항미사일 ({BOMB_OPTIONS.length}종)
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-1">
                    <button
                      type="button"
                      onClick={() =>
                        setModConfig({
                          ...modConfig,
                          bombKind: null,
                          maxBombs: 0,
                        })
                      }
                      className={`p-1.5 rounded border text-left transition-colors cursor-pointer ${
                        !modConfig.bombKind
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100 font-bold'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-[10.5px]">미탑재 (None)</div>
                      <div className="text-[9px] text-slate-500">공대지 무장 미장착</div>
                    </button>
                    {BOMB_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setModConfig({
                            ...modConfig,
                            bombKind: opt.id as BombKind,
                            maxBombs: Math.max(modConfig.maxBombs, 4),
                          })
                        }
                        className={`p-1.5 rounded border text-left transition-colors cursor-pointer ${
                          modConfig.bombKind === opt.id
                            ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                            : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-[10.5px] truncate">{opt.labelKo}</span>
                          <span className="text-[8.5px] text-emerald-300 shrink-0">{opt.category}</span>
                        </div>
                        <div className="text-[9px] text-slate-400 tabular-nums">
                          시설 <b className="text-rose-300">{opt.facilityDamage}</b> · 지갑{' '}
                          <b className="text-emerald-300">{opt.vehicleDamage}</b> · 폭발 {opt.blastRadius}m
                        </div>
                      </button>
                    ))}
                  </div>

                  {modConfig.bombKind && (
                    <div className="flex items-center gap-3">
                      <span className="text-slate-400">장착 수량:</span>
                      <input
                        type="range"
                        min="0"
                        max="32"
                        step="2"
                        value={modConfig.maxBombs}
                        onChange={(e) => setModConfig({ ...modConfig, maxBombs: parseInt(e.target.value, 10) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-12 text-right font-bold text-cyan-300">{modConfig.maxBombs} 발</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Countermeasures */}
              <div className="bg-[#0c1826] border border-cyan-900/40 rounded-lg p-3 space-y-3">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5 border-b border-cyan-900/30 pb-1.5">
                  <Radio className="w-4 h-4 text-cyan-400" />
                  방어 카운터메저 (Flares & Chaff Countermeasures)
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 block mb-1">플레어 (적외선 기만체)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="16"
                        max="256"
                        step="8"
                        value={modConfig.maxFlares}
                        onChange={(e) => setModConfig({ ...modConfig, maxFlares: parseInt(e.target.value, 10) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-12 text-right font-bold text-cyan-300">{modConfig.maxFlares} 발</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">채프 (레이더 교란 알루미늄박)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="16"
                        max="256"
                        step="8"
                        value={modConfig.maxChaff}
                        onChange={(e) => setModConfig({ ...modConfig, maxChaff: parseInt(e.target.value, 10) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-12 text-right font-bold text-cyan-300">{modConfig.maxChaff} 발</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FULL WEAPON STATS CATALOG */}
          {activeTab === 'STATS' && (
            <WeaponStatsCatalogPanel
              selectedCannon={modConfig.cannonWeapon}
              selectedIr={modConfig.irMissileKind}
              selectedRadar={modConfig.radarMissileKind}
              selectedBomb={modConfig.bombKind}
            />
          )}

          {/* TAB 4: AVIONICS, STEALTH & FUEL */}
          {activeTab === 'AVIONICS' && (
            <div className="space-y-4">
              <div className="bg-[#0c1826] border border-cyan-900/40 rounded-lg p-3 space-y-3">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5 border-b border-cyan-900/30 pb-1.5">
                  <Radio className="w-4 h-4 text-cyan-400" />
                  레이더 & 스텔스 RCS 제원 (Radar & Stealth RCS)
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-slate-400 block mb-1">
                      레이더 최대 탐지 거리 (Radar Search Range)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="20000"
                        max="250000"
                        step="5000"
                        value={modConfig.radarRange}
                        onChange={(e) => setModConfig({ ...modConfig, radarRange: parseInt(e.target.value, 10) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-16 text-right font-bold text-cyan-300">
                        {Math.round(modConfig.radarRange / 1000)} km
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">
                      레이더 반사 면적 (RCS Stealth Factor)
                      <span className="text-slate-500 ml-1">
                        ({modConfig.rcs <= 0.15 ? '스텔스기' : modConfig.rcs <= 0.8 ? '저피탐' : modConfig.rcs <= 1.5 ? '통상 전투기' : '대형 폭격기/지원기'})
                      </span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="0.05"
                        max="2.8"
                        step="0.05"
                        value={modConfig.rcs}
                        onChange={(e) => setModConfig({ ...modConfig, rcs: parseFloat(e.target.value) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-16 text-right font-bold text-cyan-300">{modConfig.rcs.toFixed(2)} m²</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#0c1826] border border-cyan-900/40 rounded-lg p-3 space-y-3">
                <div className="text-cyan-400 font-bold flex items-center gap-1.5 border-b border-cyan-900/30 pb-1.5">
                  <Fuel className="w-4 h-4 text-cyan-400" />
                  연료 시스템 (Fuel System & Burn Rates)
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-slate-400 block mb-1">내부 연료 탑재량 (Max Fuel Capacity)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="2000"
                        max="180000"
                        step="500"
                        value={modConfig.maxFuelKg}
                        onChange={(e) => setModConfig({ ...modConfig, maxFuelKg: parseInt(e.target.value, 10) })}
                        className="flex-1 accent-cyan-400 cursor-pointer"
                      />
                      <span className="w-24 text-right font-bold text-cyan-300">
                        {modConfig.maxFuelKg.toLocaleString()} kg
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-400 block mb-1">밀리터리 순항 연비</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min="0.5"
                          max="12"
                          step="0.1"
                          value={modConfig.milFuelBurnPerSec}
                          onChange={(e) =>
                            setModConfig({ ...modConfig, milFuelBurnPerSec: parseFloat(e.target.value) })
                          }
                          className="flex-1 accent-cyan-400 cursor-pointer"
                        />
                        <span className="w-16 text-right font-bold text-cyan-300">
                          {Number(modConfig.milFuelBurnPerSec).toFixed(1)} kg/s
                        </span>
                      </div>
                    </div>

                    {hasAfterburner && (
                      <div>
                        <label className="text-slate-400 block mb-1">애프터버너 연비</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min="0.5"
                            max="35"
                            step="0.5"
                            value={modConfig.abFuelBurnPerSec}
                            onChange={(e) =>
                              setModConfig({ ...modConfig, abFuelBurnPerSec: parseFloat(e.target.value) })
                            }
                            className="flex-1 accent-cyan-400 cursor-pointer"
                          />
                          <span className="w-16 text-right font-bold text-cyan-300">
                            {Number(modConfig.abFuelBurnPerSec).toFixed(1)} kg/s
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions & Upgrade Cost */}
        <div className="p-3 border-t border-cyan-900/50 bg-[#070e17] flex flex-col gap-2 shrink-0">
          {/* Itemized Upgrade Invoice */}
          <div className="bg-[#0b1725] border border-slate-800 rounded-lg px-3 py-2 text-[11px] tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-slate-300 font-bold flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>개조 청구 비용</span>
              </span>
              <span
                className={`font-black ${
                  costBreakdown.totalCost === 0
                    ? 'text-emerald-300'
                    : costBreakdown.totalCost > credits
                      ? 'text-rose-400'
                      : 'text-amber-300'
                }`}
              >
                {costBreakdown.totalCost === 0
                  ? '무료 (보유 사양)'
                  : `${costBreakdown.totalCost.toLocaleString()} CR`}
              </span>
            </div>
            {costBreakdown.items.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1 max-h-14 overflow-y-auto">
                {costBreakdown.items.map((item) => (
                  <span
                    key={item.label}
                    className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700/80 text-[9.5px] text-slate-300"
                  >
                    {item.label} (+{item.cost.toLocaleString()})
                  </span>
                ))}
              </div>
            )}
            {costBreakdown.totalCost > credits && (
              <div className="mt-1 text-[10px] text-rose-400 font-bold">
                자금 부족 ({(costBreakdown.totalCost - credits).toLocaleString()} CR 추가 필요 · 적기 격추/시설 타격으로 획득)
              </div>
            )}
          </div>

          <div className="flex items-center justify-between bg-[#0b1725] border border-cyan-900/40 rounded-lg px-3 py-2">
            <div>
              <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-cyan-400" />
                실전 출격 모딩 사양 적용
              </div>
              <div className="text-[10px] text-slate-400">
                활성화 시 결제된 모딩 사양으로 출격하며 멀티플레이 방에 반영됩니다.
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleApplySortie}
              className={`px-3 py-1.5 rounded-lg border font-black text-xs transition-all cursor-pointer ${
                isModActive
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {isModActive ? 'ON (적용 중)' : 'OFF (기본값)'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleExportJson}
              className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>JSON 백업/불러오기</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreset('DEFAULT')}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors cursor-pointer"
              >
                기본 제원
              </button>

              <button
                type="button"
                disabled={costBreakdown.totalCost > credits}
                onClick={handleSave}
                className={`px-4 py-1.5 rounded-lg border text-xs font-black tracking-wider transition-all flex items-center gap-1.5 ${
                  costBreakdown.totalCost > credits
                    ? 'border-rose-700/60 bg-rose-950/50 text-rose-300 opacity-70 cursor-not-allowed'
                    : 'border-cyan-500 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 shadow-[0_0_12px_rgba(6,182,212,0.3)] cursor-pointer'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {costBreakdown.totalCost > 0
                    ? `구매 및 저장 (${costBreakdown.totalCost.toLocaleString()} CR)`
                    : '모딩 사양 저장'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* JSON Import/Export Modal */}
      {jsonModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[#0b1622] border border-cyan-900 rounded-lg p-4 flex flex-col gap-3 font-mono-hud text-xs">
            <div className="flex items-center justify-between border-b border-cyan-900/40 pb-2">
              <div className="font-bold text-cyan-400">모딩 데이터 JSON 내보내기 / 가져오기</div>
              <button
                type="button"
                onClick={() => setJsonModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              value={jsonContent}
              onChange={(e) => setJsonContent(e.target.value)}
              className="w-full h-64 bg-[#070e17] border border-slate-700 rounded p-2 text-[11px] font-mono text-cyan-300 focus:outline-none focus:border-cyan-400 resize-none"
              placeholder="여기에 JSON 모딩 데이터를 붙여넣으세요..."
            />

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(jsonContent);
                  setNotice('클립보드에 복사되었습니다.');
                }}
                className="px-3 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>복사하기</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setJsonModalOpen(false)}
                  className="px-3 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => handleImportJson(jsonContent)}
                  className="px-4 py-1.5 rounded border border-emerald-500 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-bold flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>적용하기 (Import)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
