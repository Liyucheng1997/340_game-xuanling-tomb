import * as T from 'three';

// Base class for everything placed in a level (split out to avoid circular imports).
export class Entity {
  constructor(L, spec) {
    this.L = L; this.spec = spec; this.id = spec.id; this.type = spec.type;
    this.group = new T.Group();
    this.group.position.set(spec.x, spec.oy || 0, spec.z);
    L.root.add(this.group);
    this.focus = null; this.focusRadius = 0.45;
  }
  interaction() { return null; }
  update() {}
  respawn() {}
  get pos() { return this.group.position; }
}
