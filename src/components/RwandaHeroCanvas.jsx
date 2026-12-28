import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import provinces from "../data/rwanda-provinces.geo.json";

const CENTER = { longitude: 29.885, latitude: -1.95 };
const MAP_SCALE = 2.8;
const KIGALI = [30.0619, -1.9441];
const COLORS = ["#187bff", "#0f5ddd", "#0b4ba9", "#138cff", "#0c3979"];

function project([longitude, latitude]) {
  return [
    (longitude - CENTER.longitude) * MAP_SCALE,
    (latitude - CENTER.latitude) * MAP_SCALE,
  ];
}

function createProvince(feature) {
  const outerRing = feature.geometry.coordinates[0];
  const shape = new THREE.Shape();
  outerRing.forEach((point, index) => {
    const [x, y] = project(point);
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: .12,
    bevelEnabled: false,
    curveSegments: 1,
  });
  const borderGeometry = new THREE.BufferGeometry().setFromPoints(
    outerRing.map((point) => new THREE.Vector3(...project(point), .14)),
  );
  return { geometry, borderGeometry };
}

function Province({ feature, index, geometry: provinceGeometry, active, onActivate, onSelectProvince }) {
  const meshRef = useRef(null);

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const target = active ? .22 : .04;
    meshRef.current.position.z = THREE.MathUtils.damp(meshRef.current.position.z, target, 8, delta);
  });

  return (
    <group
      onPointerOver={(event) => {
        event.stopPropagation();
        onActivate(feature.properties.name);
      }}
      onPointerOut={(event) => {
        event.stopPropagation();
        onActivate(null);
      }}
      onClick={(event) => {
        event.stopPropagation();
        onSelectProvince(feature.properties.name);
      }}
    >
      <mesh ref={meshRef} geometry={provinceGeometry.geometry} position={[0, 0, .04]}>
        <meshStandardMaterial
          color={active ? "#44aaff" : COLORS[index % COLORS.length]}
          emissive={active ? "#0a66ff" : "#06316f"}
          emissiveIntensity={active ? .72 : .2}
          metalness={.3}
          roughness={.44}
          transparent
          opacity={active ? .58 : .44}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <line geometry={provinceGeometry.borderGeometry}>
        <lineBasicMaterial color={active ? "#a5dcff" : "#62b8ff"} transparent opacity={active ? .95 : .7} />
      </line>
    </group>
  );
}

function KigaliMarker() {
  const [x, y] = project(KIGALI);
  const markerRef = useRef(null);
  useFrame(({ clock }) => {
    if (markerRef.current) {
      markerRef.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2.2) * .08);
    }
  });

  const star = useMemo(() => {
    const shape = new THREE.Shape();
    for (let point = 0; point < 8; point += 1) {
      const angle = point * Math.PI / 4 - Math.PI / 2;
      const radius = point % 2 === 0 ? .17 : .075;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (point === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);

  return (
    <group position={[x, y, .46]} ref={markerRef}>
      <mesh geometry={star}>
        <meshBasicMaterial color="#ffa800" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, -.02]}>
        <ringGeometry args={[.22, .25, 32]} />
        <meshBasicMaterial color="#ffa800" transparent opacity={.76} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Building({ x, width, height, color, windows = 3 }) {
  const baseY = -3.05;
  const depth = .34;
  const windowPositions = [];
  for (let column = 0; column < windows; column += 1) {
    for (let row = 1; row <= Math.floor(height / .27); row += 1) {
      windowPositions.push([
        x - width / 2 + (column + .5) * width / windows,
        baseY + row * .27,
        depth / 2 + .012,
      ]);
    }
  }

  return (
    <group>
      <mesh position={[x, baseY + height / 2, 0]}>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color={color} metalness={.48} roughness={.34} />
      </mesh>
      {windowPositions.map(([windowX, windowY, windowZ], index) => (
        <mesh key={`${x}-${index}`} position={[windowX, windowY, windowZ]}>
          <planeGeometry args={[.045, .075]} />
          <meshBasicMaterial color="#ffa800" transparent opacity={index % 4 === 0 ? .95 : .55} />
        </mesh>
      ))}
    </group>
  );
}

function KigaliSkyline() {
  const buildings = [
    { x: -1.15, width: .56, height: 1.2, color: "#0b2554", windows: 3 },
    { x: -.48, width: .54, height: 1.7, color: "#123d79", windows: 3 },
    { x: .28, width: .74, height: 1.04, color: "#0c2b61", windows: 4 },
    { x: 1.12, width: .64, height: 1.43, color: "#17437e", windows: 3 },
    { x: 1.88, width: .6, height: .98, color: "#0a2453", windows: 3 },
    { x: 2.56, width: .52, height: 1.25, color: "#123669", windows: 3 },
  ];

  return (
    <group position={[.5, 0, .72]}>
      <mesh position={[.02, -3.09, -.12]}>
        <boxGeometry args={[5.2, .08, .68]} />
        <meshBasicMaterial color="#0b66dc" transparent opacity={.52} />
      </mesh>
      {buildings.map((building) => <Building key={building.x} {...building} />)}
      <group position={[-.85, -3.05, .24]}>
        <mesh position={[0, .16, 0]}>
          <cylinderGeometry args={[.58, .62, .32, 16]} />
          <meshStandardMaterial color="#0d3470" metalness={.42} roughness={.38} />
        </mesh>
        <mesh position={[0, .43, 0]}>
          <sphereGeometry args={[.58, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#1a5793" metalness={.52} roughness={.28} />
        </mesh>
        <mesh position={[0, .46, .01]}>
          <torusGeometry args={[.55, .015, 6, 32]} />
          <meshBasicMaterial color="#73c9ff" />
        </mesh>
      </group>
    </group>
  );
}

function BackgroundGrid() {
  const grid = useMemo(() => {
    const points = [];
    for (let coordinate = -6; coordinate <= 6; coordinate += .6) {
      points.push(new THREE.Vector3(coordinate, -3.7, -1.4), new THREE.Vector3(coordinate, 3.2, -1.4));
      points.push(new THREE.Vector3(-6, coordinate * .65, -1.4), new THREE.Vector3(6, coordinate * .65, -1.4));
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, []);

  return (
    <group>
      <lineSegments geometry={grid}>
        <lineBasicMaterial color="#2a76ce" transparent opacity={.11} />
      </lineSegments>
      <mesh position={[0, 0, -2]}>
        <planeGeometry args={[14, 10]} />
        <meshBasicMaterial color="#061440" transparent opacity={.11} />
      </mesh>
    </group>
  );
}

function AmbientParticles() {
  const particlesRef = useRef(null);
  const positions = useMemo(() => {
    const values = [];
    for (let index = 0; index < 52; index += 1) {
      const seed = index * 127.1;
      values.push(
        ((Math.sin(seed) + 1) * 5.2) - 5.2,
        ((Math.sin(seed * 1.7) + 1) * 3.2) - 3.2,
        -1.1 + ((index % 5) * .12),
      );
    }
    return new Float32Array(values);
  }, []);

  useFrame(({ clock }) => {
    if (particlesRef.current) {
      particlesRef.current.position.y = Math.sin(clock.elapsedTime * .18) * .06;
    }
  });

  return (
    <points ref={particlesRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#8dcaff" size={.025} transparent opacity={.65} sizeAttenuation />
    </points>
  );
}

function SceneContent({ activeProvince, onProvinceChange, onSelectProvince, zoom, scrollZoom }) {
  const sceneRef = useRef(null);
  const drag = useRef({ active: false, lastX: 0, lastY: 0, x: 0, y: 0 });
  const { camera, pointer, size } = useThree();
  const geometries = useMemo(() => provinces.features.map(createProvince), []);
  const city = project(KIGALI);
  const cameraDistance = size.width < 600 ? 16 : 13.5;

  useFrame((_, delta) => {
    if (!sceneRef.current) return;
    const rotationY = THREE.MathUtils.clamp(pointer.x * .09 + drag.current.x, -.25, .25);
    const rotationX = THREE.MathUtils.clamp(-pointer.y * .055 + drag.current.y, -.16, .16);
    sceneRef.current.rotation.y = THREE.MathUtils.damp(sceneRef.current.rotation.y, rotationY, 5, delta);
    sceneRef.current.rotation.x = THREE.MathUtils.damp(sceneRef.current.rotation.x, rotationX, 5, delta);
    const countryZoom = zoom * (1 + scrollZoom * .18);
    sceneRef.current.scale.setScalar(THREE.MathUtils.damp(sceneRef.current.scale.x, countryZoom, 5, delta));
    const focus = scrollZoom * .35;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, city[0] * focus, 4, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraDistance / (1 + scrollZoom * .12), 4, delta);
    camera.lookAt(city[0] * focus, 0, 0);
  });

  const handlePointerDown = (event) => {
    if (event.button !== 0 && event.pointerType !== "touch") return;
    drag.current.active = true;
    drag.current.lastX = event.clientX;
    drag.current.lastY = event.clientY;
    event.stopPropagation();
    event.target.setPointerCapture?.(event.pointerId);
  };
  const handlePointerMove = (event) => {
    if (!drag.current.active) return;
    drag.current.x = THREE.MathUtils.clamp(drag.current.x + (event.clientX - drag.current.lastX) * .002, -.22, .22);
    drag.current.y = THREE.MathUtils.clamp(drag.current.y + (event.clientY - drag.current.lastY) * .002, -.14, .14);
    drag.current.lastX = event.clientX;
    drag.current.lastY = event.clientY;
  };
  const handlePointerUp = (event) => {
    drag.current.active = false;
    event.target.releasePointerCapture?.(event.pointerId);
  };

  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight position={[3, 5, 8]} intensity={2.2} color="#a8d7ff" />
      <pointLight position={[-3, 1, 4]} intensity={18} color="#0a66ff" distance={12} />
      <BackgroundGrid />
      <AmbientParticles />
      <group
        ref={sceneRef}
        position={[.45, .05, 0]}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerMissed={() => onProvinceChange(null)}
      >
        {provinces.features.map((feature, index) => (
          <Province
            key={feature.properties.name}
            feature={feature}
            index={index}
            geometry={geometries[index]}
            active={activeProvince === feature.properties.name}
            onActivate={onProvinceChange}
            onSelectProvince={onSelectProvince}
          />
        ))}
        <KigaliMarker />
        <KigaliSkyline />
      </group>
    </>
  );
}

export default function RwandaHeroCanvas({
  activeProvince,
  onProvinceChange,
  onSelectProvince,
  visible,
  zoom,
  scrollZoom,
}) {
  return (
    <div className="rwanda-webgl-layer" aria-hidden="true">
      <Canvas
        dpr={[1, 1.35]}
        frameloop={visible ? "always" : "never"}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        camera={{ position: [0, 0, 13], fov: 38, near: .1, far: 60 }}
        onPointerMissed={() => onProvinceChange(null)}
      >
        <SceneContent
          activeProvince={activeProvince}
          onProvinceChange={onProvinceChange}
          onSelectProvince={onSelectProvince}
          zoom={zoom}
          scrollZoom={scrollZoom}
        />
      </Canvas>
    </div>
  );
}
