"""Voice off, band off: htdemucs with 2 stems, for the MusicMentor app.
Runs on cpu-basic. If the Space has ZeroGPU hardware it uses that instead, with no change here."""
import os, shutil, tempfile, time
from pathlib import Path

import gradio as gr
import soundfile as sf
import torch
from demucs.apply import apply_model
from demucs.audio import AudioFile
from demucs.pretrained import get_model

try:
    import spaces                       # only there on ZeroGPU
    gpu = spaces.GPU(duration=60)
except Exception:
    gpu = lambda f: f

MAX_SECONDS = 6 * 60
WORK = Path(tempfile.gettempdir()) / "stems"
WORK.mkdir(exist_ok=True)
torch.set_num_threads(os.cpu_count() or 2)
model = get_model("htdemucs").eval()    # loaded once, when the Space starts


def sweep(age=1800):
    """Deletes results older than half an hour, so the disk never fills up."""
    for d in WORK.iterdir():
        if time.time() - d.stat().st_mtime > age:
            shutil.rmtree(d, ignore_errors=True)


@gpu
def vocals_of(mix):
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    ref = mix.mean(0)
    mean, std = ref.mean(), ref.std() + 1e-8
    with torch.no_grad():
        out = apply_model(model.to(dev), ((mix - mean) / std)[None], device=dev, shifts=0, split=True, overlap=0.1)[0]
    return (out[model.sources.index("vocals")] * std + mean).cpu()


def separate(path):
    if not path:
        raise gr.Error("Choose a song first.")
    sweep()
    try:
        mix = AudioFile(path).read(streams=0, samplerate=model.samplerate, channels=2)
    except Exception:
        raise gr.Error("That file could not be opened. Try an MP3 or M4A.")
    if mix.shape[-1] > (MAX_SECONDS + 5) * model.samplerate:
        raise gr.Error("That song is too long. Choose one of up to 6 minutes.")
    voice = vocals_of(mix)
    d = Path(tempfile.mkdtemp(dir=WORK))
    out = []
    for name, x in (("vocals", voice), ("no_vocals", mix - voice)):
        f = d / f"{name}.wav"
        sf.write(f, x.clamp(-1, 1).T.numpy(), model.samplerate, subtype="PCM_16")
        out.append(str(f))
    return out


demo = gr.Interface(
    separate,
    gr.Audio(type="filepath", label="Song"),
    [gr.Audio(type="filepath", label="Voice"), gr.Audio(type="filepath", label="Band")],
    title="MusicMentor stems",
    api_name="separate",
    flagging_mode="never",
    delete_cache=(600, 1800),           # Gradio's own copies: checked every 10 minutes, gone after 30
)
demo.queue(max_size=20, default_concurrency_limit=1)

if __name__ == "__main__":
    demo.launch(server_name="0.0.0.0", server_port=int(os.environ.get("PORT", 7860)))
