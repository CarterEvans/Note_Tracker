How models/bachi-classical-q8.onnx was made (2026-12-09).
1. git clone github.com/AndyWeasley2004/BACHI_Chord_Recognition to /tmp/models/bachi; download classical_film_kdec (best_model.pt, config.yaml, vocab.pkl) from huggingface.co/datasets/Itsuki-music/BACHI_Chord_Recognition.
2. python export.py <checkpoint dir> bachi_cl.onnx   (torch; the decoder's 3 masked steps unrolled with torch.where; checks it matches forward_infer)
3. python -c "from onnxruntime.quantization.shape_inference import quant_pre_process as p;p('bachi_cl.onnx','pre.onnx',skip_symbolic_shape=True);from onnxruntime.quantization import quantize_dynamic,QuantType;quantize_dynamic('pre.onnx','bachi-classical-q8.onnx',weight_type=QuantType.QInt8,op_types_to_quantize=['MatMul','Gemm','Conv','Gather'])"
4. Check: python run_ort.py <model> <midi dir> <out dir>, then score with tools/score-mozart.js-style scoring. DCML Mozart root match: PyTorch 75.7%, ONNX 75.7%, 8-bit 75.7%, in the page (onnxruntime-web) 75.7%.
Inputs: roll float32 [1,384,88] (12 frames a quarter, 32 beats), valid bool [1,384]. Outputs: root, quality, bass ids [1,64] (one per half beat); vocab in bachi.js.

2026-12-09 speed-up: models/bachi-classical-q4.onnx replaces the 8-bit file. From pre.onnx: MatMulNBitsQuantizer(bits=4, block_size=32, is_symmetric=True) (runs on WebGPU), then the two embedding weights (glu_conv, project) stored int8 per output channel behind DequantizeLinear. 22 MB, Mozart 75.8% (Python and onnxruntime-web). In Carter's Chrome: WebGPU ~0.15 s per 32-beat window (batch of 4), first run ~7 s (shaders); wasm 1 thread ~1.2-1.7 s per window.

2026-12-17: models/bachi-pop-q4.onnx (Carter picked "Rule + BACHI pop names"; pop model trained on POP909 only, MIT).
Same steps with pop909_film_kdec (its vocab adds sus2, sus4 qualities), then MatMulNBitsQuantizer(bits=4, block_size=32,
is_symmetric=True), then m.embedding.glu_conv.weight and m.embedding.project.weight stored int8 per output channel
(scale = max|w|/127) behind DequantizeLinear(axis=0). 22 MB. Mozart same root: alone 60.5%, naming chord-rule.js stretches 62.9%.
torch came from pypi (download.pytorch.org is blocked in the cloud container); run_ort.py needs the pop vocab path.
