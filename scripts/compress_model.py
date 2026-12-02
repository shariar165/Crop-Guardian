# Halves an exported model: every float32 weight is stored as float16 and cast back to float32 inside
# the graph, so the arithmetic stays float32. On the 24 parity images this changed no decision and
# moved no logit by more than 0.05 (docs/quantity-plan.md, PR 2). Activations are not quantized:
# EfficientNet-B0 loses its decisions when they are.
# Run: pip install onnx numpy
#      python scripts/compress_model.py <in.onnx> <out.onnx>
import sys
import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

def fp16_weights(model):
    """Every float32 weight stored as float16, cast back to float32 inside the graph: half the file,
    the same float32 arithmetic."""
    g = model.graph
    keep, casts = [], []
    for init in g.initializer:
        arr = numpy_helper.to_array(init)
        if arr.dtype == np.float32 and arr.size > 16:
            assert np.abs(arr).max() < 65504, init.name   # float16's range
            half = numpy_helper.from_array(arr.astype(np.float16), init.name + '__fp16')
            keep.append(half)
            casts.append(helper.make_node('Cast', [half.name], [init.name], to=TensorProto.FLOAT, name=init.name + '__cast'))
        else:
            keep.append(init)
    del g.initializer[:]
    g.initializer.extend(keep)
    nodes = list(g.node)
    del g.node[:]
    g.node.extend(casts + nodes)
    return model

if __name__ == '__main__':
    src, dst = sys.argv[1:3]
    m = fp16_weights(onnx.load(src))
    onnx.checker.check_model(m)
    onnx.save(m, dst)
