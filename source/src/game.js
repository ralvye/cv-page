// Reglas del juego: objetos recolectables, puntaje, combo, cronómetro y pantalla final.
import * as THREE from 'three';
import { poseAt, ROAD_LIFT, ICON_MOUND_H, heightAt } from './world.js';

const TIME_LIMIT = 90;
const COMBO_WINDOW = 3;
const BEST_KEY = 'pista-turbo-record';

const ITEMS = {
  coin: { label: 'Monedas', points: 10, color: 0xffc93c },
  gem: { label: 'Gemas', points: 100, color: 0x4ce0ff },
  trophy: { label: 'Trofeos', points: 200, color: 0xffd86b },
  station: { label: 'Cajas estrella', points: 50 },
  wood: { label: 'Cajas de madera', points: 20 },
  barrel: { label: 'Barriles', points: 30 },
  bush: { label: 'Arbustos', points: 5 },
  jump: { label: 'Saltos' },
  finish: { label: 'Bonus de meta' },
};

function collectibleMesh(type) {
  const geometry =
    type === 'coin'
      ? new THREE.CylinderGeometry(0.55, 0.55, 0.14, 24).rotateX(Math.PI / 2)
      : type === 'gem'
        ? new THREE.OctahedronGeometry(0.8)
        : new THREE.TorusKnotGeometry(0.55, 0.2, 80, 12);
  const color = ITEMS[type].color;
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.3 }),
  );
  mesh.castShadow = true;
  return mesh;
}

export function createGame(scene, camera, curve) {
  const $ = (id) => document.getElementById(id);
  const tally = Object.fromEntries(Object.keys(ITEMS).map((k) => [k, { count: 0, points: 0 }]));
  const pickups = [];
  let score = 0;
  let time = TIME_LIMIT;
  let combo = 0;
  let comboTimer = 0;
  let airTime = 0;
  let finish = null;
  let over = false;
  const projected = new THREE.Vector3();

  function readBest() {
    try {
      return Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  }
  let best = readBest();

  function add(type, x, y, z, base = ITEMS[type].points) {
    combo += 1;
    comboTimer = COMBO_WINDOW;
    const multiplier = Math.min(5, 1 + Math.floor(combo / 5));
    const points = base * multiplier;
    score += points;
    tally[type].count += 1;
    tally[type].points += points;
    popup(`+${points}`, x, y, z, type);
  }

  function popup(text, x, y, z, type) {
    projected.set(x, y, z).project(camera);
    if (projected.z > 1) return;
    const node = document.createElement('span');
    node.className = `pop pop-${type}`;
    node.textContent = text;
    node.style.left = `${THREE.MathUtils.clamp((projected.x + 1) * 50, 5, 95)}%`;
    node.style.top = `${THREE.MathUtils.clamp((1 - projected.y) * 50, 12, 85)}%`;
    $('pops').append(node);
    node.addEventListener('animationend', () => node.remove());
  }

  function place(type, x, z, y) {
    const mesh = collectibleMesh(type);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    pickups.push({ type, mesh, x, y, z, radius: type === 'coin' ? 2 : 2.6, taken: false });
  }

  function build({ finishT, obstacles, ramps, trophies }) {
    const end = poseAt(curve, finishT);
    finish = { x: end.x, z: end.z };
    // Filas de 5 monedas que alternan de carril a lo largo de la pista
    const lanes = [0, -1.3, 1.3, 0, 1.3, -1.3];
    const groups = 14;
    for (let g = 0; g < groups; g++) {
      const start = 0.03 + (g / groups) * (finishT - 0.06);
      for (let i = 0; i < 5; i++) {
        const p = poseAt(curve, start + i * 0.006);
        const lane = lanes[g % lanes.length];
        const x = p.x + Math.cos(p.yaw) * lane;
        const z = p.z - Math.sin(p.yaw) * lane;
        place('coin', x, z, heightAt(ramps, x, z) + 1.1);
      }
    }
    // Gemas fuera de la pista, en sitios libres de árboles y rocas
    for (let g = 0; g < 8; g++) {
      const p = poseAt(curve, 0.08 + g * 0.1 * finishT);
      for (const lateral of [g % 2 ? 8 : -8, g % 2 ? -8 : 8, g % 2 ? 6 : -6]) {
        const x = p.x + Math.cos(p.yaw) * lateral;
        const z = p.z - Math.sin(p.yaw) * lateral;
        if (obstacles.every((o) => !o.solid || Math.hypot(o.x - x, o.z - z) > o.r + 2)) {
          place('gem', x, z, heightAt(ramps, x, z) + 1.3);
          break;
        }
      }
    }
    trophies.forEach(({ x, z }) => place('trophy', x, z, ROAD_LIFT + ICON_MOUND_H + 1.3));
  }

  function onHit(obstacle) {
    if (over) return;
    if (obstacle.solid) {
      combo = 0;
      return;
    }
    const type = obstacle.kind;
    if (ITEMS[type]?.points) add(type, obstacle.x, 2, obstacle.z);
  }

  function end(reachedFinish) {
    over = true;
    if (reachedFinish) {
      const bonus = 500 + Math.ceil(time) * 20;
      score += bonus;
      tally.finish = { count: 1, points: bonus };
    }
    const record = score > best;
    if (record) {
      best = score;
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch {
        /* sin almacenamiento: el récord dura solo esta partida */
      }
    }
    $('end-title').textContent = reachedFinish ? '¡Llegaste a la meta!' : '¡Se acabó el tiempo!';
    $('end-score').textContent = score;
    $('end-record').textContent = record ? '🏆 Nuevo récord' : `Récord: ${best}`;
    $('end-table').replaceChildren(
      ...Object.entries(tally)
        .filter(([, t]) => t.count)
        .map(([type, t]) => {
          const row = document.createElement('li');
          row.append(
            Object.assign(document.createElement('span'), { textContent: `${ITEMS[type].label} × ${t.count}` }),
            Object.assign(document.createElement('b'), { textContent: t.points }),
          );
          return row;
        }),
    );
    $('end').hidden = false;
  }

  function hud() {
    $('score').textContent = score;
    $('time').textContent = Math.ceil(time);
    $('best').textContent = Math.max(best, score);
    const multiplier = Math.min(5, 1 + Math.floor(combo / 5));
    $('combo').textContent = multiplier > 1 ? `Combo x${multiplier}` : '';
    $('time').parentElement.classList.toggle('low', time < 15);
  }

  function update(dt, car, elapsed, started) {
    for (const p of pickups) {
      if (p.taken) continue;
      p.mesh.rotation.y = elapsed * 2.4 + p.x;
      p.mesh.position.y = p.y + Math.sin(elapsed * 3 + p.z) * 0.15;
      if (!started || over) continue;
      if (Math.hypot(car.x - p.x, car.z - p.z) < p.radius && Math.abs(car.y + 0.8 - p.y) < 3) {
        p.taken = true;
        p.mesh.visible = false;
        add(p.type, p.x, p.y, p.z);
      }
    }
    if (started && !over) {
      time = Math.max(0, time - dt);
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;

      const airborne = car.y > car.groundY + 0.25;
      if (airborne) airTime += dt;
      else if (airTime > 0.35) {
        add('jump', car.x, car.y + 2, car.z, Math.round(airTime * 10) * 10);
        airTime = 0;
      } else airTime = 0;

      if (time < TIME_LIMIT - 8 && finish && Math.hypot(car.x - finish.x, car.z - finish.z) < 4) end(true);
      else if (time === 0) end(false);
    }
    hud();
  }

  $('again').addEventListener('click', () => location.reload());
  return {
    build,
    update,
    onHit,
    get over() {
      return over;
    },
  };
}
