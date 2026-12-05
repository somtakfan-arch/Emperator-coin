package fr.skindeep.paper.swarm;

import org.joml.Vector3f;

/** Куда поставить каждый воксель: центр и размер по осям, относительно якоря роя. */
public record Frame(Vector3f[] pos, Vector3f[] scale) {
    public static Frame of(int n) {
        Vector3f[] p = new Vector3f[n];
        Vector3f[] s = new Vector3f[n];
        for (int i = 0; i < n; i++) {
            p[i] = new Vector3f();
            s[i] = new Vector3f();
        }
        return new Frame(p, s);
    }

    public int size() {
        return pos.length;
    }

    public Frame copy() {
        Frame f = of(size());
        for (int i = 0; i < size(); i++) {
            f.pos[i].set(pos[i]);
            f.scale[i].set(scale[i]);
        }
        return f;
    }
}
