import * as THREE from 'three';

export interface CamState {
  target: THREE.Vector3;
  azimuth: number;
  polar: number;
  radius: number;
}

interface HomeState extends CamState {
  fov: number;
}

const TARGET_BOUNDS = { minX: -96, maxX: 128, minZ: -98, maxZ: 96 };

function homeFor(aspect: number): HomeState {
  if (aspect < 0.85) {
    // portrait phone: steeper, higher view fitted to the city width
    const fov = 48;
    const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const radius = 215 / (2 * tan * Math.max(0.32, aspect));
    return { target: new THREE.Vector3(12, 0, 2), azimuth: -0.3, polar: 0.62, radius, fov };
  }
  if (aspect < 1.25) {
    const fov = 40;
    const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const radius = 235 / (2 * tan * aspect);
    return { target: new THREE.Vector3(8, 0, -1), azimuth: -0.4, polar: 0.82, radius, fov };
  }
  return { target: new THREE.Vector3(2, 11, -2), azimuth: -0.48, polar: 0.92, radius: 334, fov: 36 };
}

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private width = 1;
  private height = 1;
  private aspect = 16 / 9;
  private home: HomeState;
  private current: CamState;
  private desired: CamState;
  private fovCurrent: number;
  private fovDesired: number;
  private atHome = true;
  private focused = false;
  private inset = { right: 0, bottom: 0 };
  private insetTarget = { right: 0, bottom: 0 };

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.home = homeFor(this.aspect);
    this.current = this.copyState(this.home);
    this.desired = this.copyState(this.home);
    this.fovCurrent = this.home.fov;
    this.fovDesired = this.home.fov;
    this.applyProjection();
  }

  private copyState(s: CamState): CamState {
    return { target: s.target.clone(), azimuth: s.azimuth, polar: s.polar, radius: s.radius };
  }

  setViewport(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.aspect = this.width / this.height;
    const prev = this.home;
    const next = homeFor(this.aspect);
    this.home = next;
    if (this.atHome) {
      this.current = this.copyState(next);
      this.desired = this.copyState(next);
      this.fovCurrent = next.fov;
      this.fovDesired = next.fov;
    } else {
      this.fovDesired = next.fov;
      this.clampDesired();
      if (this.focused) {
        this.desired.radius = next.radius * 0.52;
        this.desired.azimuth = next.azimuth;
        this.desired.polar = Math.max(0.36, next.polar - 0.06);
      } else {
        // keep user zoom relative to the new home distance
        const ratio = next.radius / Math.max(1, prev.radius);
        this.desired.radius *= ratio;
        this.current.radius *= ratio;
      }
    }
  }

  get narrow(): boolean {
    return this.aspect < 0.85;
  }

  get viewWidth(): number {
    return this.width;
  }

  get viewHeight(): number {
    return this.height;
  }

  private clampDesired(): void {
    const d = this.desired;
    d.target.x = THREE.MathUtils.clamp(d.target.x, TARGET_BOUNDS.minX, TARGET_BOUNDS.maxX);
    d.target.z = THREE.MathUtils.clamp(d.target.z, TARGET_BOUNDS.minZ, TARGET_BOUNDS.maxZ);
    d.target.y = THREE.MathUtils.clamp(d.target.y, 0, 14);
    d.azimuth = Math.atan2(Math.sin(d.azimuth), Math.cos(d.azimuth));
    d.polar = THREE.MathUtils.clamp(d.polar, 0.3, 1.16);
    d.radius = THREE.MathUtils.clamp(d.radius, this.home.radius * 0.16, this.home.radius * 1.6);
  }

  focus(x: number, z: number, immediate = false): void {
    const h = this.home;
    this.desired.target.set(x, 4.2, z);
    this.desired.azimuth = h.azimuth;
    this.desired.polar = Math.max(0.36, h.polar - 0.06);
    this.desired.radius = h.radius * 0.52;
    this.fovDesired = h.fov;
    this.focused = true;
    this.atHome = false;
    this.clampDesired();
    if (immediate) this.snap();
  }

  goHome(immediate = false): void {
    this.desired = this.copyState(this.home);
    this.fovDesired = this.home.fov;
    this.focused = false;
    this.atHome = true;
    this.clampDesired();
    if (immediate) this.snap();
  }

  snap(): void {
    const c = this.copyState(this.desired);
    this.current = c;
    this.fovCurrent = this.fovDesired;
    this.inset.right = this.insetTarget.right;
    this.inset.bottom = this.insetTarget.bottom;
    // Apply the pose immediately so a synchronous first render is positioned correctly.
    const sinP = Math.sin(c.polar);
    this.camera.position.set(
      c.target.x + c.radius * sinP * Math.sin(c.azimuth),
      c.target.y + c.radius * Math.cos(c.polar),
      c.target.z + c.radius * sinP * Math.cos(c.azimuth),
    );
    this.camera.lookAt(c.target);
    this.applyProjection();
  }

  zoom(factor: number): void {
    this.desired.radius *= factor;
    this.atHome = false;
    this.clampDesired();
  }

  /** Orbit by a pointer delta in pixels. */
  orbit(dx: number, dy: number): void {
    this.desired.azimuth -= dx * 0.0046;
    this.desired.polar -= dy * 0.0036;
    this.atHome = false;
    this.focused = false;
    this.clampDesired();
  }

  /** Drag the map content by a pointer delta in pixels. */
  pan(dx: number, dy: number): void {
    const d = this.desired;
    const s = d.radius * 0.00155;
    const rightX = Math.cos(d.azimuth);
    const rightZ = -Math.sin(d.azimuth);
    const fwdX = -Math.sin(d.azimuth);
    const fwdZ = -Math.cos(d.azimuth);
    d.target.x += (-rightX * dx + fwdX * dy) * s;
    d.target.z += (-rightZ * dx + fwdZ * dy) * s;
    this.atHome = false;
    this.focused = false;
    this.clampDesired();
  }

  setInset(right: number, bottom: number): void {
    this.insetTarget.right = right;
    this.insetTarget.bottom = bottom;
  }

  update(dt: number, reducedMotion: boolean): void {
    const k = reducedMotion ? 1 : 1 - Math.exp(-Math.min(Math.max(dt, 0), 0.05) * 5.6);
    const c = this.current;
    const d = this.desired;
    c.target.lerp(d.target, k);
    c.azimuth += (d.azimuth - c.azimuth) * k;
    c.polar += (d.polar - c.polar) * k;
    c.radius += (d.radius - c.radius) * k;
    this.fovCurrent += (this.fovDesired - this.fovCurrent) * k;
    this.inset.right += (this.insetTarget.right - this.inset.right) * k;
    this.inset.bottom += (this.insetTarget.bottom - this.inset.bottom) * k;

    const sinP = Math.sin(c.polar);
    this.camera.position.set(
      c.target.x + c.radius * sinP * Math.sin(c.azimuth),
      c.target.y + c.radius * Math.cos(c.polar),
      c.target.z + c.radius * sinP * Math.cos(c.azimuth),
    );
    this.camera.lookAt(c.target);
    this.applyProjection();
  }

  private applyProjection(): void {
    const cam = this.camera;
    cam.aspect = this.aspect;
    cam.fov = this.fovCurrent;
    cam.updateProjectionMatrix();
    const right = this.inset.right;
    const bottom = this.inset.bottom;
    if (right > 0.5 || bottom > 0.5) {
      cam.setViewOffset(this.width, this.height, right, bottom, this.width, this.height);
    } else if (cam.view && cam.view.enabled) {
      cam.clearViewOffset();
    }
  }
}
