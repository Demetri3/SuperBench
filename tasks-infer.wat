;; npx -p wabt wat2wasm tasks-infer.wat -o /tmp/infer.wasm
;; 11 rows of 65 f32 weights (last column is bias), 1024 8x8 images, outputs.
(module
 (memory (export "memory") 5)
 (func (export "predict") (local $i i32) (local $c i32) (local $k i32)
  (local $w i32) (local $sum f32) (local $best f32) (local $index i32)
  (loop $image
   (local.set $best (f32.const -inf))
   (local.set $c (i32.const 0))
   (loop $label
    (local.set $w (i32.mul (local.get $c) (i32.const 260)))
    (local.set $sum (f32.load offset=256 (local.get $w)))
    (local.set $k (i32.const 0))
    (loop $pixel
     (local.set $sum (f32.add (local.get $sum)
       (f32.mul (f32.load (i32.add (local.get $w) (local.get $k)))
        (f32.load offset=2860 (i32.add (local.get $i) (local.get $k))))))
     (local.set $k (i32.add (local.get $k) (i32.const 4)))
     (br_if $pixel (i32.lt_u (local.get $k) (i32.const 256))))
    (if (f32.gt (local.get $sum) (local.get $best))
      (then (local.set $index (local.get $c)) (local.set $best (local.get $sum))))
    (local.set $c (i32.add (local.get $c) (i32.const 1)))
    (br_if $label (i32.lt_u (local.get $c) (i32.const 11))))
   (i32.store offset=265004 (i32.shr_u (local.get $i) (i32.const 6)) (local.get $index))
   (local.set $i (i32.add (local.get $i) (i32.const 256)))
   (br_if $image (i32.lt_u (local.get $i) (i32.const 262144))))))
