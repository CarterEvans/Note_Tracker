How models/bachi-classical-q8.onnx was made (2026-12-09).
1. git clone github.com/AndyWeasley2004/BACHI_Chord_Recognition to /tmp/models/bachi; download classical_film_kdec (best_model.pt, config.yaml, vocab.pkl) from huggingface.co/datasets/Itsuki-music/BACHI_Chord_Recognition.
2. python export.py <checkpoint dir> bachi_cl.onnx   (torch; the decoder's 3 masked steps unrolled with torch.where; checks it matches forward_infer)
3. python -c "from onnxruntime.quantization.shape_inference import quant_pre_process as p;p('bachi_cl.onnx','pre.onnx',skip_symbolic_shape=True);from onnxruntime.quantization import quantize_dynamic,QuantType;quantize_dynamic('pre.onnx','bachi-classical-q8.onnx',weight_type=QuantType.QInt8,op_types_to_quantize=['MatMul','Gemm','Conv','Gather'])"
4. Check: python run_ort.py <model> <midi dir> <out dir>, then score with tools/score-mozart.js-style scoring. DCML Mozart root match: PyTorch 75.7%, ONNX 75.7%, 8-bit 75.7%, in the page (onnxruntime-web) 75.7%.
Inputs: roll float32 [1,384,88] (12 frames a quarter, 32 beats), valid bool [1,384]. Outputs: root, quality, bass ids [1,64] (one per half beat); vocab in bachi.js.
