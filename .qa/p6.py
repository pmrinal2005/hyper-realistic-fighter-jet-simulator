f='/home/user/sandbox/native/patrol.c'; s=open(f).read()
def R(a,b,n=1):
    global s
    assert a in s,a[:90]
    s=s.replace(a,b,n)
i=s.index("int h = 255; if (a1 - a0 < 4"); j=s.index("        }\n      }\n    }\n    // near coordinates and the way from")
s=s[:i]+"""int h = 255, l = 0; if (a1 - a0 < 4 && b1 - b0 < 4) { h = 0; l = 255; for (int b = b0; b <= b1; b++) for (int a = a0; a <= a1; a++) { const int k = span[b * bw + a]; h = maxi(h, k & 255); l = mini(l, k >> 8); } }
          if (h - l < 4 && h < thr) { // background of one depth
            if (h) where4(c, dx, dy, dz, ih, az, sp(qOf[(h + maxi(l, 1)) >> 1]), &r, &t);
            cell(pol, WT, pitch, nC1 + 1, 0, out, W, xb, xe, yb, ye, FX(r[0]), FX(r[1]), FX(r[2]), FX(r[3]), FX(t[0]), FX(t[1]), FX(t[2]), FX(t[3])); continue;
          }
"""+s[j:]
R("""        const int* P = pol + (V >> 16) * pitch + (U >> 16);
        if ((int)ALPHA""","""#ifdef __wasm_simd128__
        if (x + 4 <= xe && (int)ALPHA(U, V) >= thr && (int)ALPHA(U + dU * 3, V + dV * 3) >= thr && (int)ALPHA(U + dU, V + dV) >= thr && (int)ALPHA(U + dU * 2, V + dV * 2) >= thr) {
          v128_t m0, m1, m2, m3; const int pole = 0, nC = 0; TAKE(m0, U, V) TAKE(m1, U + dU, V + dV) TAKE(m2, U + dU * 2, V + dV * 2) TAKE(m3, U + dU * 3, V + dV * 3)
          wasm_v128_store(q, wasm_v128_or(wasm_u8x16_narrow_i16x8(wasm_u16x8_shr(JOIN(m0, m1), 8), wasm_u16x8_shr(JOIN(m2, m3), 8)), wasm_i32x4_splat(0xff000000)));
          x += 3; q += 3; U += dU * 3; V += dV * 3; E += dE * 3; F += dF * 3; continue;
        }
#endif
        const int* P = pol + (V >> 16) * pitch + (U >> 16);
        if ((int)ALPHA""")
open(f,'w').write(s)
