import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GiftCelebrationEvent } from '../types/AVYRA';
import { resolveGiftAnimationSpec } from '../engine/GiftAnimationEngine';
import { buildGift3DScene } from '../engine/Gift3DModels';
import { getGiftPriceDesignSpec } from '../engine/businessRules';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import { GiftScreenMotionChoreography, GiftVectorEmblem } from './GiftVisualDesigns';

interface StageVisualProfile {
  gradient: string;
  borderGlow: string;
  accentHex: string;
  particleEmojis: string[];
}

const STAGE_PROFILES: Record<string, StageVisualProfile> = {
  g_superbike: {
    gradient: 'from-[#0D2B3E] via-[#1B0D2C] to-[#080712]',
    borderGlow: 'rgba(37, 244, 238, 0.9)',
    accentHex: '#25F4EE',
    particleEmojis: ['🏍️', '⚡', '🔥', '🏁'],
  },
  g_scooter: {
    gradient: 'from-[#421C10] via-[#211012] to-[#0B0710]',
    borderGlow: 'rgba(255, 123, 84, 0.8)',
    accentHex: '#FF7B54',
    particleEmojis: ['🛵', '💨', '✨', '🌃'],
  },
  g_helicopter: {
    gradient: 'from-[#0C2C4D] via-[#0B192E] to-[#060914]',
    borderGlow: 'rgba(56, 189, 248, 0.9)',
    accentHex: '#38BDF8',
    particleEmojis: ['🚁', '🔦', '💨', '✨'],
  },
  g_phoenix: {
    gradient: 'from-[#56141F] via-[#2D0E14] to-[#0D050A]',
    borderGlow: 'rgba(255, 158, 0, 0.92)',
    accentHex: '#FF9E00',
    particleEmojis: ['🦅', '🔥', '✨', '👑'],
  },
  g_dj_booth: {
    gradient: 'from-[#18294A] via-[#1B0E36] to-[#080614]',
    borderGlow: 'rgba(37, 244, 238, 0.86)',
    accentHex: '#25F4EE',
    particleEmojis: ['🎧', '🎶', '⚡', '🔊'],
  },
  g_trophy: {
    gradient: 'from-[#462B07] via-[#241608] to-[#0D0906]',
    borderGlow: 'rgba(255, 209, 102, 0.9)',
    accentHex: '#FFD166',
    particleEmojis: ['🏆', '🥇', '✨', '🎊'],
  },
  g_shooting_star: {
    gradient: 'from-[#0F2452] via-[#111536] to-[#060816]',
    borderGlow: 'rgba(255, 209, 102, 0.85)',
    accentHex: '#FFD166',
    particleEmojis: ['🌠', '⭐', '✨', '💫'],
  },
  g_paper_plane: {
    gradient: 'from-[#0D2E46] via-[#0D1A2B] to-[#060A14]',
    borderGlow: 'rgba(37, 244, 238, 0.78)',
    accentHex: '#25F4EE',
    particleEmojis: ['✈️', '💨', '✨', '🩵'],
  },
  g_bouquet: {
    gradient: 'from-[#520D2D] via-[#290B1C] to-[#0D050B]',
    borderGlow: 'rgba(242, 56, 104, 0.86)',
    accentHex: '#F23868',
    particleEmojis: ['💐', '🌹', '🌸', '✨'],
  },
  g_boba: {
    gradient: 'from-[#0F3829] via-[#0B201B] to-[#060E0D]',
    borderGlow: 'rgba(52, 211, 153, 0.8)',
    accentHex: '#34D399',
    particleEmojis: ['🧋', '🧊', '✨', '💚'],
  },
  g_love_heart: {
    gradient: 'from-[#4E0B28] via-[#280818] to-[#0E050B]',
    borderGlow: 'rgba(255, 46, 110, 0.78)',
    accentHex: '#FF2E6E',
    particleEmojis: ['💖', '💗', '✨', '💕'],
  },
  g_flying_kiss: {
    gradient: 'from-[#520A2A] via-[#2B081B] to-[#0E050C]',
    borderGlow: 'rgba(242, 56, 104, 0.84)',
    accentHex: '#F23868',
    particleEmojis: ['💋', '💖', '✨', '💘'],
  },
  g_love_letter: {
    gradient: 'from-[#4A0D2B] via-[#26091B] to-[#0D050B]',
    borderGlow: 'rgba(255, 77, 136, 0.82)',
    accentHex: '#FF4D88',
    particleEmojis: ['💌', '💖', '✨', '🌸'],
  },
  g_promise_ring: {
    gradient: 'from-[#1F123E] via-[#1B0928] to-[#090512]',
    borderGlow: 'rgba(56, 189, 248, 0.88)',
    accentHex: '#38BDF8',
    particleEmojis: ['💍', '💎', '✨', '💖'],
  },
  g_love_wings: {
    gradient: 'from-[#481238] via-[#240B28] to-[#0C0512]',
    borderGlow: 'rgba(255, 209, 102, 0.9)',
    accentHex: '#FFD166',
    particleEmojis: ['🪽', '💖', '👑', '✨'],
  },
  g_chiya: {
    gradient: 'from-[#3B1E0E] via-[#1E110B] to-[#0D0807]',
    borderGlow: 'rgba(245, 158, 11, 0.65)',
    accentHex: '#F59E0B',
    particleEmojis: ['♨️', '✨', '🫖', '🌿'],
  },
  g_momo: {
    gradient: 'from-[#3E1A0E] via-[#22100B] to-[#0F0807]',
    borderGlow: 'rgba(255, 123, 84, 0.68)',
    accentHex: '#FF7B54',
    particleEmojis: ['🥟', '🌶️', '💨', '✨'],
  },
  g_rose: {
    gradient: 'from-[#4A0E27] via-[#240B1A] to-[#0E0710]',
    borderGlow: 'rgba(242, 56, 104, 0.72)',
    accentHex: '#F23868',
    particleEmojis: ['🌺', '🌸', '🥀', '✨'],
  },
  g_selroti: {
    gradient: 'from-[#422607] via-[#221506] to-[#0E0906]',
    borderGlow: 'rgba(255, 209, 102, 0.72)',
    accentHex: '#FFD166',
    particleEmojis: ['✨', '🌟', '🍯', '🎉'],
  },
  g_laphing: {
    gradient: 'from-[#4C0D0D] via-[#250A0A] to-[#100608]',
    borderGlow: 'rgba(239, 68, 68, 0.78)',
    accentHex: '#EF4444',
    particleEmojis: ['🔥', '💥', '🌶️', '⚡'],
  },
  g_marigold: {
    gradient: 'from-[#472905] via-[#281806] to-[#110B05]',
    borderGlow: 'rgba(251, 191, 36, 0.75)',
    accentHex: '#FBBF24',
    particleEmojis: ['🌼', '🏵️', '🪔', '✨'],
  },
  g_khukuri: {
    gradient: 'from-[#1B2738] via-[#101723] to-[#080B12]',
    borderGlow: 'rgba(56, 189, 248, 0.75)',
    accentHex: '#38BDF8',
    particleEmojis: ['⚡', '🗡️', '🛡️', '✨'],
  },
  g_dhaka: {
    gradient: 'from-[#3B1246] via-[#210D2C] to-[#0C0714]',
    borderGlow: 'rgba(255, 209, 102, 0.78)',
    accentHex: '#FFD166',
    particleEmojis: ['💎', '✨', '👑', '🎊'],
  },
  g_lantern: {
    gradient: 'from-[#441E08] via-[#231209] to-[#0E0808]',
    borderGlow: 'rgba(251, 146, 60, 0.8)',
    accentHex: '#FB923C',
    particleEmojis: ['🏮', '🕯️', '✨', '🪔'],
  },
  g_sarangi: {
    gradient: 'from-[#31174E] via-[#1C0E2E] to-[#0B0714]',
    borderGlow: 'rgba(167, 139, 250, 0.82)',
    accentHex: '#A78BFA',
    particleEmojis: ['🎶', '🎵', '🎼', '✨'],
  },
  g_yacht: {
    gradient: 'from-[#0A304A] via-[#0B1E30] to-[#060C16]',
    borderGlow: 'rgba(37, 244, 238, 0.8)',
    accentHex: '#25F4EE',
    particleEmojis: ['🌊', '🐬', '✨', '💦'],
  },
  g_supercar: {
    gradient: 'from-[#320D4F] via-[#1B0930] to-[#080512]',
    borderGlow: 'rgba(192, 132, 252, 0.85)',
    accentHex: '#C084FC',
    particleEmojis: ['⚡', '💨', '🔥', '🏁'],
  },
  g_palace: {
    gradient: 'from-[#421B0D] via-[#26101B] to-[#0C0712]',
    borderGlow: 'rgba(255, 209, 102, 0.88)',
    accentHex: '#FFD166',
    particleEmojis: ['🎆', '🎇', '✨', '👑'],
  },
  g_everest: {
    gradient: 'from-[#0F3154] via-[#101E38] to-[#070B16]',
    borderGlow: 'rgba(56, 189, 248, 0.9)',
    accentHex: '#38BDF8',
    particleEmojis: ['❄️', '⚡', '👑', '🏔️'],
  },
  g_galaxy: {
    gradient: 'from-[#2A0E5C] via-[#120A2E] to-[#05030D]',
    borderGlow: 'rgba(168, 85, 247, 0.92)',
    accentHex: '#A855F7',
    particleEmojis: ['🪐', '🌠', '⭐', '✨'],
  },
  g_tika_jamara: {
    gradient: 'from-[#5E1328] via-[#2D0A18] to-[#11060B]',
    borderGlow: 'rgba(242, 56, 104, 0.88)',
    accentHex: '#F23868',
    particleEmojis: ['🌺', '🌾', '✨', '🎊'],
  },
  g_tihar_diyo: {
    gradient: 'from-[#4E1A06] via-[#291008] to-[#100706]',
    borderGlow: 'rgba(255, 209, 102, 0.9)',
    accentHex: '#FFD166',
    particleEmojis: ['🪔', '🌼', '✨', '🕯️'],
  },
  g_holi_abir: {
    gradient: 'from-[#4A0E3D] via-[#1E1438] to-[#0B0917]',
    borderGlow: 'rgba(37, 244, 238, 0.85)',
    accentHex: '#25F4EE',
    particleEmojis: ['🎨', '💜', '💛', '✨'],
  },
  g_chhath_arghya: {
    gradient: 'from-[#542207] via-[#2B150A] to-[#0D0A12]',
    borderGlow: 'rgba(251, 191, 36, 0.9)',
    accentHex: '#FBBF24',
    particleEmojis: ['🌞', '🌾', '🌊', '✨'],
  },
  g_yomari: {
    gradient: 'from-[#3D1D0D] via-[#21110A] to-[#0D0807]',
    borderGlow: 'rgba(245, 158, 11, 0.78)',
    accentHex: '#F59E0B',
    particleEmojis: ['🥮', '♨️', '🍯', '✨'],
  },
  g_damaru_trishul: {
    gradient: 'from-[#2E1348] via-[#190B29] to-[#080510]',
    borderGlow: 'rgba(167, 139, 250, 0.9)',
    accentHex: '#A78BFA',
    particleEmojis: ['🔱', '🪘', '🔥', '✨'],
  },
  g_teej_madal: {
    gradient: 'from-[#5E0E1F] via-[#183121] to-[#090F0C]',
    borderGlow: 'rgba(239, 68, 68, 0.84)',
    accentHex: '#EF4444',
    particleEmojis: ['🪘', '💚', '🎶', '✨'],
  },
  g_ice_cream: {
    gradient: 'from-[#163B2D] via-[#0E241E] to-[#060E0C]',
    borderGlow: 'rgba(255, 209, 102, 0.78)',
    accentHex: '#FFD166',
    particleEmojis: ['🍦', '❄️', '✨', '💚'],
  },
  g_heart_me: {
    gradient: 'from-[#4E0B28] via-[#260918] to-[#0E050B]',
    borderGlow: 'rgba(255, 46, 110, 0.84)',
    accentHex: '#FF2E6E',
    particleEmojis: ['🫶', '💖', '✨', '🔥'],
  },
  g_gg_pulse: {
    gradient: 'from-[#0D2E46] via-[#131838] to-[#060814]',
    borderGlow: 'rgba(37, 244, 238, 0.88)',
    accentHex: '#25F4EE',
    particleEmojis: ['⚡', '🎮', '🔥', '💎'],
  },
  g_finger_heart: {
    gradient: 'from-[#4E0B28] via-[#29091D] to-[#0E050B]',
    borderGlow: 'rgba(255, 77, 136, 0.82)',
    accentHex: '#FF4D88',
    particleEmojis: ['🫰', '💖', '✨', '🌸'],
  },
  g_friendship_band: {
    gradient: 'from-[#422806] via-[#241606] to-[#0E0905]',
    borderGlow: 'rgba(245, 158, 11, 0.82)',
    accentHex: '#F59E0B',
    particleEmojis: ['📿', '✨', '🤝', '💛'],
  },
  g_perfume: {
    gradient: 'from-[#46114B] via-[#230B29] to-[#0B0510]',
    borderGlow: 'rgba(232, 121, 249, 0.85)',
    accentHex: '#E879F9',
    particleEmojis: ['✨', '🌸', '💎', '💫'],
  },
  g_confetti_blast: {
    gradient: 'from-[#3B2508] via-[#1F1228] to-[#0A0612]',
    borderGlow: 'rgba(255, 209, 102, 0.88)',
    accentHex: '#FFD166',
    particleEmojis: ['🎉', '🎊', '✨', '💎'],
  },
  g_sunglasses_ar: {
    gradient: 'from-[#0C2B42] via-[#220C2E] to-[#060814]',
    borderGlow: 'rgba(37, 244, 238, 0.9)',
    accentHex: '#25F4EE',
    particleEmojis: ['🕶️', '⚡', '💎', '✨'],
  },
  g_birthday_stage: {
    gradient: 'from-[#520D2D] via-[#2B1038] to-[#0C0612]',
    borderGlow: 'rgba(255, 143, 177, 0.88)',
    accentHex: '#FF8FB1',
    particleEmojis: ['🎂', '🕯️', '🎉', '✨'],
  },
  g_money_gun: {
    gradient: 'from-[#0D3B1E] via-[#102612] to-[#060E08]',
    borderGlow: 'rgba(34, 197, 94, 0.92)',
    accentHex: '#22C55E',
    particleEmojis: ['💸', '🪙', '💵', '✨'],
  },
  g_rocket: {
    gradient: 'from-[#42150B] via-[#1B1035] to-[#060814]',
    borderGlow: 'rgba(255, 123, 84, 0.92)',
    accentHex: '#FF7B54',
    particleEmojis: ['🚀', '🔥', '⭐', '⚡'],
  },
  g_diamond_gun: {
    gradient: 'from-[#0C3152] via-[#17113B] to-[#060814]',
    borderGlow: 'rgba(56, 189, 248, 0.95)',
    accentHex: '#38BDF8',
    particleEmojis: ['💎', '⚡', '✨', '💠'],
  },
  g_interstellar: {
    gradient: 'from-[#16274F] via-[#1C0D3E] to-[#050412]',
    borderGlow: 'rgba(37, 244, 238, 0.95)',
    accentHex: '#25F4EE',
    particleEmojis: ['🛸', '🌌', '⭐', '⚡'],
  },
  g_planet: {
    gradient: 'from-[#163459] via-[#1A133B] to-[#050614]',
    borderGlow: 'rgba(245, 158, 11, 0.95)',
    accentHex: '#F59E0B',
    particleEmojis: ['🪐', '✨', '🌟', '💎'],
  },
  g_diamond_flight: {
    gradient: 'from-[#0C3559] via-[#111B38] to-[#050814]',
    borderGlow: 'rgba(56, 189, 248, 0.95)',
    accentHex: '#38BDF8',
    particleEmojis: ['🛩️', '💎', '⚡', '✨'],
  },
  g_lion: {
    gradient: 'from-[#542805] via-[#2B1207] to-[#0D0604]',
    borderGlow: 'rgba(255, 209, 102, 0.98)',
    accentHex: '#FFD166',
    particleEmojis: ['🦁', '👑', '🔥', '⚡'],
  },
  g_thunder_garuda: {
    gradient: 'from-[#4E2307] via-[#16193B] to-[#060712]',
    borderGlow: 'rgba(255, 209, 102, 0.98)',
    accentHex: '#FFD166',
    particleEmojis: ['⚡', '🦅', '🔥', '👑'],
  },
  g_universe: {
    gradient: 'from-[#3B0C66] via-[#150A3B] to-[#04020D]',
    borderGlow: 'rgba(232, 121, 249, 0.98)',
    accentHex: '#E879F9',
    particleEmojis: ['🌠', '🪐', '👑', '💎'],
  },
};

export function getStageProfile(giftId?: string): StageVisualProfile {
  return (
    (giftId && STAGE_PROFILES[giftId]) || {
      gradient: 'from-[#2A1848] via-[#150E26] to-[#0B0714]',
      borderGlow: 'rgba(242, 56, 104, 0.72)',
      accentHex: '#F23868',
      particleEmojis: ['✨', '🎉', '💫', '🎊'],
    }
  );
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const GiftAnimationStage: React.FC<{
  celebration: GiftCelebrationEvent;
}> = ({ celebration }) => {
  const { t } = useAVYRAI18n();
  const profile = getStageProfile(celebration.giftId);
  const spec = resolveGiftAnimationSpec(celebration);
  const priceSpec = getGiftPriceDesignSpec(celebration.totalCoins || 1);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const pointerTiltRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const comboCount = celebration.comboCount ?? 1;
  const comboCountRef = useRef<number>(comboCount);
  const comboBurstElapsedRef = useRef<number>(-99);
  const totalElapsedRef = useRef<number>(0);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    comboCountRef.current = comboCount;
    if (comboCount >= 2) {
      comboBurstElapsedRef.current = totalElapsedRef.current;
    }
  }, [comboCount]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let isTimeoutFrame = false;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const width = Math.max(220, container.clientWidth);
    const height = Math.max(180, container.clientHeight);
    renderer.setSize(width, height, false);

    const scene = new THREE.Scene();
    const giftInstance = buildGift3DScene(celebration.giftId, {
      accentHex: profile.accentHex,
      isPackage: celebration.isPackage,
    });
    scene.add(giftInstance.root);

    // 3D Combo Surge FX Group (Energy Halo + Expanding Shockwave + Spiral Vortex Shards)
    const comboGroup = new THREE.Group();
    scene.add(comboGroup);

    const haloGeo = new THREE.TorusGeometry(1.42, 0.032, 12, 56);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = Math.PI / 2.35;
    comboGroup.add(haloMesh);

    const shockGeo = new THREE.RingGeometry(0.65, 0.88, 48);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0x25f4ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockMesh = new THREE.Mesh(shockGeo, shockMat);
    shockMesh.rotation.x = -Math.PI / 2;
    shockMesh.position.y = -0.68;
    comboGroup.add(shockMesh);

    const vortexMaxCount = 64;
    const shardGeo = new THREE.OctahedronGeometry(0.055, 0);
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const vortexInst = new THREE.InstancedMesh(shardGeo, shardMat, vortexMaxCount);
    vortexInst.frustumCulled = false;
    vortexInst.visible = false;
    comboGroup.add(vortexInst);
    const comboDummy = new THREE.Object3D();

    // Studio Environment Map (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-Point Warm/Cool Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1c1024, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      giftInstance.keyLightColor,
      giftInstance.keyLightIntensity
    );
    keyLight.position.set(3.5, 5.5, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -2.5;
      keyLight.shadow.camera.right = 2.5;
      keyLight.shadow.camera.top = 2.5;
      keyLight.shadow.camera.bottom = -2.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(giftInstance.rimLightColor, 1.85);
    rimLight.position.set(-3.5, 2.2, -3.5);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.copy(giftInstance.cameraPos);
    camera.lookAt(giftInstance.cameraTarget);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.round(entry.contentRect.width));
        const h = Math.max(160, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let tiltX = 0;
    let tiltY = 0;
    let simElapsed = 0;
    totalElapsedRef.current = 0;
    if (comboCountRef.current >= 2) {
      comboBurstElapsedRef.current = 0;
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        isTimeoutFrame = true;
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          isTimeoutFrame = true;
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          isTimeoutFrame = true;
          frameId = window.setTimeout(cb, 80);
        }
      };
      isTimeoutFrame = true;
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      totalElapsedRef.current = elapsed;

      const activeCombo = comboCountRef.current;
      const isCombo = activeCombo >= 2;
      const isPrestigeStage = priceSpec.band >= 4;
      const intensityTier = isCombo ? Math.min(4, activeCombo) : 1;
      const speedMult = isCombo ? Math.min(2.1, 1 + (intensityTier - 1) * 0.28) : 1;
      simElapsed += delta * speedMult;

      giftInstance.update(simElapsed, delta * speedMult);

      // Update 3D Combo & Price-Scaled Vortex, Halo Ring & Lighting Surge
      const timeSinceBurst = elapsed - comboBurstElapsedRef.current;
      const burstPulse =
        isCombo && timeSinceBurst >= 0 && timeSinceBurst < 0.75
          ? Math.sin((timeSinceBurst / 0.75) * Math.PI)
          : 0;

      if (isCombo || isPrestigeStage) {
        const comboHex = isCombo
          ? intensityTier >= 4
            ? 0xf23868
            : intensityTier === 3
              ? 0x25f4ee
              : 0xffd166
          : Number.parseInt(priceSpec.accentHex.replace('#', ''), 16) || 0xffd166;

        haloMat.color.setHex(comboHex);
        haloMat.opacity = isCombo
          ? 0.42 + Math.sin(elapsed * 7) * 0.18 + burstPulse * 0.3
          : 0.22 + (priceSpec.band - 3) * 0.08 + Math.sin(elapsed * 3.5) * 0.08;
        haloMesh.rotation.z = elapsed * (isCombo ? 1.8 + intensityTier * 0.55 : 0.9 + (priceSpec.band - 3) * 0.25);
        haloMesh.rotation.y = Math.sin(elapsed * 2.2) * 0.35;
        haloMesh.scale.setScalar(
          isCombo
            ? 0.95 + intensityTier * 0.08 + burstPulse * 0.18
            : 0.92 + (priceSpec.band - 3) * 0.07
        );

        if (isCombo && timeSinceBurst >= 0 && timeSinceBurst < 0.9) {
          const ringProgress = timeSinceBurst / 0.9;
          shockMat.color.setHex(comboHex);
          shockMat.opacity = (1 - ringProgress) * 0.88;
          shockMesh.scale.setScalar(0.55 + ringProgress * (2.4 + intensityTier * 0.4));
        } else if (!isCombo && priceSpec.band >= 5 && elapsed < 1.1) {
          const introProgress = elapsed / 1.1;
          shockMat.color.setHex(comboHex);
          shockMat.opacity = (1 - introProgress) * 0.65;
          shockMesh.scale.setScalar(0.55 + introProgress * (1.8 + (priceSpec.band - 4) * 0.45));
        } else {
          shockMat.opacity = 0;
        }

        vortexInst.visible = true;
        shardMat.color.setHex(comboHex);
        const activeShards = Math.min(
          vortexMaxCount,
          isCombo ? 18 + intensityTier * 11 : Math.max(12, priceSpec.ambientMotifCount)
        );
        for (let i = 0; i < vortexMaxCount; i += 1) {
          if (i >= activeShards) {
            comboDummy.scale.setScalar(0);
            comboDummy.updateMatrix();
            vortexInst.setMatrixAt(i, comboDummy.matrix);
            continue;
          }
          const orbitSpeed = isCombo ? 2.2 + intensityTier * 0.65 : 1.2 + (priceSpec.band - 3) * 0.25;
          const angle = elapsed * orbitSpeed + i * ((Math.PI * 2) / activeShards) * 2;
          const cyc = (elapsed * (0.55 + (i % 5) * 0.1) + i / activeShards) % 1;
          const radius = 1.0 + Math.sin(cyc * Math.PI) * (0.48 + (isCombo ? intensityTier * 0.12 : (priceSpec.band - 3) * 0.08));
          comboDummy.position.set(
            Math.cos(angle) * radius,
            -0.85 + cyc * 2.35,
            Math.sin(angle) * radius
          );
          comboDummy.rotation.set(elapsed * 3.2 + i, elapsed * 2.5, 0);
          comboDummy.scale.setScalar((isCombo ? 0.65 : 0.48) + (i % 3) * 0.28 + burstPulse * 0.4);
          comboDummy.updateMatrix();
          vortexInst.setMatrixAt(i, comboDummy.matrix);
        }
        vortexInst.instanceMatrix.needsUpdate = true;

        rimLight.intensity =
          1.85 * priceSpec.stageIntensity + (isCombo ? intensityTier * 0.6 + burstPulse * 1.1 : 0);
        keyLight.intensity =
          giftInstance.keyLightIntensity *
          priceSpec.stageIntensity *
          (isCombo ? 1 + intensityTier * 0.1 : 1);
      } else {
        haloMat.opacity = 0;
        shockMat.opacity = 0;
        vortexInst.visible = false;
        rimLight.intensity = 1.85 * priceSpec.stageIntensity;
        keyLight.intensity = giftInstance.keyLightIntensity * priceSpec.stageIntensity;
      }

      // Dynamic Camera Combo FOV Punch + Price-Scaled Orbital Sway + Damped Parallax Tilt
      const targetFov = 40 + burstPulse * (2.8 + intensityTier * 1.1);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 10, delta);
        camera.updateProjectionMatrix();
      }
      const orbitalSwayX =
        priceSpec.band >= 5 ? Math.sin(elapsed * 0.9) * (priceSpec.band >= 7 ? 0.22 : 0.14) : 0;
      const shakeX = burstPulse * Math.sin(elapsed * 42) * 0.06;
      const shakeY = burstPulse * Math.cos(elapsed * 38) * 0.045;
      tiltX = THREE.MathUtils.damp(tiltX, pointerTiltRef.current.x, 6, delta);
      tiltY = THREE.MathUtils.damp(tiltY, pointerTiltRef.current.y, 6, delta);
      camera.position.set(
        giftInstance.cameraPos.x + tiltX * 0.9 + shakeX + orbitalSwayX,
        giftInstance.cameraPos.y + tiltY * 0.55 + shakeY,
        giftInstance.cameraPos.z
      );
      camera.lookAt(giftInstance.cameraTarget);

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        isTimeoutFrame = false;
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      if (isTimeoutFrame) window.clearTimeout(frameId);
      else window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      haloGeo.dispose();
      haloMat.dispose();
      shockGeo.dispose();
      shockMat.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      giftInstance.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    celebration.id,
    celebration.giftId,
    celebration.isPackage,
    profile.accentHex,
    priceSpec.band,
    priceSpec.accentHex,
    priceSpec.ambientMotifCount,
    priceSpec.stageIntensity,
  ]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerTiltRef.current = { x: nx * 0.85, y: -ny * 0.65 };
  };

  const handlePointerLeave = () => {
    pointerTiltRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      key={celebration.id}
      data-gift-anim={spec.id}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative h-[36dvh] min-h-[205px] max-h-[340px] sm:h-72 md:h-80 w-full overflow-hidden rounded-2xl bg-transparent select-none"
      style={
        celebration.festiveAccentHex
          ? {
              boxShadow: `inset 0 0 0 1px ${celebration.festiveAccentHex}55, 0 0 28px ${celebration.festiveAccentHex}33`,
            }
          : priceSpec.band >= 4
            ? {
                boxShadow: `inset 0 0 0 1px ${priceSpec.borderHex}, 0 0 28px ${priceSpec.glowRgba}`,
              }
            : undefined
      }
    >
      {/* Dedicated Transparent WebGL Canvas Container (no backdrop-filter over canvas) */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* TikTok-style On-Screen Per-Gift Motion Choreography Layer */}
      <GiftScreenMotionChoreography celebration={celebration} />

      {/* Fallback if WebGL unavailable */}
      {webglFailed && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/20">
          <div
            className={`${spec.primaryClass} flex items-center justify-center`}
            style={{ filter: `drop-shadow(0 12px 24px ${priceSpec.glowRgba})` }}
          >
            <GiftVectorEmblem
              giftId={celebration.giftId}
              emoji={celebration.giftEmoji}
              size={96}
              coinCost={celebration.totalCoins}
              showPrestigeHalo
            />
          </div>
        </div>
      )}

      {/* Minimal Combo / Festival / Price-Banded Prestige HUD when active */}
      {(comboCount >= 2 || celebration.festiveEventName || celebration.totalCoins >= 200) && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 z-[var(--z-stage)] flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {celebration.totalCoins >= 200 && (
              <span
                className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider font-mono-num tabular-nums whitespace-nowrap"
                style={{
                  background: priceSpec.ctaGradientCss,
                  color: priceSpec.ctaTextHex,
                  boxShadow: `0 0 20px ${priceSpec.glowRgba}`,
                }}
              >
                {priceSpec.band >= 7
                  ? '🌌 CELESTIAL SUPREME'
                  : priceSpec.band === 6
                    ? '💎 MYTHIC SOVEREIGN'
                    : priceSpec.band === 5
                      ? '👑 ROYAL VIP'
                      : '✨ 3D STAGE'}{' '}
                · {celebration.totalCoins.toLocaleString()} 🪙
              </span>
            )}
            {celebration.festiveEventName && (
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap"
                style={{
                  backgroundColor: 'rgba(15, 7, 26, 0.72)',
                  borderColor: `${celebration.festiveAccentHex ?? '#FFD166'}99`,
                  color: celebration.festiveAccentHex ?? '#FFD166',
                }}
              >
                🪔 {celebration.festiveEventName}
              </span>
            )}
          </div>
          {comboCount >= 2 && (
            <span
              key={comboCount}
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border whitespace-nowrap gift-pop-3d ${
                comboCount >= 4
                  ? 'bg-[#F23868]/85 border-[#FFD166] text-white'
                  : 'bg-[#FFD166]/90 border-white/50 text-[#090612]'
              }`}
            >
              🔥{' '}
              {formatT(comboCount >= 4 ? t.giftComboSuper : t.giftComboBadge, {
                count: comboCount,
              })}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

