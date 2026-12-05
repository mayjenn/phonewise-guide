"""Generate original narrated videos offline on Windows. Requires Pillow and pywin32."""
import argparse
import contextlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
import win32com.client

HERE = Path(__file__).resolve().parent
EPISODES = json.loads((HERE / "episodes.json").read_text(encoding="utf-8"))
OUT = HERE / "output"
FONTS = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
INK, WHITE, MUTE = "#102823", "#fcfcf5", "#47635a"
MINT, PALE, CORAL, LINE = "#a9f4bb", "#eaf5e8", "#ffa47e", "#c6d7c9"
FPS = 24


def font(size, bold=False):
    return ImageFont.truetype(str(FONTS / ("segoeuib.ttf" if bold else "segoeui.ttf")), size)


def put(draw, xy, value, size, color=INK, bold=False, anchor="la"):
    draw.text(xy, value, font=font(size, bold), fill=color, anchor=anchor)


def wrapped(draw, xy, value, width, size, color=INK, bold=True):
    words, lines, row = value.split(), [], ""
    face = font(size, bold)
    for word in words:
        candidate = " ".join(filter(None, [row, word]))
        if row and draw.textlength(candidate, font=face) > width:
            lines.append(row)
            row = word
        else:
            row = candidate
    lines.append(row)
    y = xy[1]
    for line in lines:
        put(draw, (xy[0], y), line, size, color, bold, "lt")
        y += round(size * 1.18)
    return y


def brand(draw, x, y, color=INK):
    draw.rounded_rectangle((x, y, x+35, y+35), radius=9, fill=color)
    for i, h in enumerate([9,15,21]):
        draw.rounded_rectangle((x+7+i*8,y+27-h,x+11+i*8,y+27),radius=2,fill=MINT)
    put(draw,(x+47,y+2),"Phonewise",27,color,True,"lt")


def panel(draw, box, scene):
    x,y,r,b = box
    width, height = r-x, b-y
    draw.rounded_rectangle(box, radius=32, fill=INK)
    inset = 28
    left,right=x+inset,r-inset
    kind=scene["kind"]
    if kind in ("pair","receipt","check"):
        rows=scene.get("rows") or [(v,"") for v in scene["items"]]
        step=(height-2*inset)/len(rows)
        for i,(name,value) in enumerate(rows):
            top=round(y+inset+i*step)
            cy=round(top+step/2)
            if i:
                draw.line((left,top,right,top),fill="#446259",width=2)
            if kind=="check":
                draw.ellipse((left,cy-12,left+24,cy+12),fill=MINT)
                draw.line([(left+5,cy),(left+10,cy+5),(left+18,cy-5)],fill=INK,width=3)
                put(draw,(left+35,cy),name,26,WHITE,True,"lm")
            else:
                put(draw,(left,cy-23),name,23,"#c0d3c5",False,"lm")
                put(draw,(left,cy+17),value,42,MINT if i==len(rows)-1 else WHITE,True,"lm")
    elif kind=="battery":
        bw=width-2*inset-16
        cy=y+height//3
        draw.rounded_rectangle((left,cy-24,left+bw,cy+24),radius=10,outline=WHITE,width=3)
        draw.rounded_rectangle((left+bw,cy-8,left+bw+9,cy+8),radius=3,fill=WHITE)
        draw.rounded_rectangle((left+7,cy-17,left+bw*.34,cy+17),radius=5,fill=CORAL)
        put(draw,(left,y+height*.60),scene["metric"],52,WHITE,True,"lm")
    else:
        cy=y+height*.43
        draw.line((left,cy,right,cy),fill="#638474",width=5)
        for i in range(7):
            cx=left+(right-left)*i/6
            draw.ellipse((cx-6,cy-6,cx+6,cy+6),fill=MINT)
        put(draw,(left,y+height*.68),scene["metric"],48,WHITE,True,"lm")


def render_scene(scene, portrait, index, count):
    w,h=(720,1280) if portrait else (1280,720)
    img=Image.new("RGB",(w,h),WHITE)
    draw=ImageDraw.Draw(img)
    margin=50 if portrait else 64
    brand(draw,margin,74 if portrait else 55)
    # Keep the vertical right rail and bottom fifth clear of Shorts playback controls.
    right=w-(105 if portrait else margin)
    draw.line((margin,149 if portrait else 116,right,149 if portrait else 116),fill=LINE,width=2)
    put(draw,(margin,200 if portrait else 178),scene["label"],22,MUTE,True,"lt")
    if portrait:
        end=wrapped(draw,(margin,257),scene["headline"],right-margin,64)
        top=max(485,end+35)
        panel(draw,(margin,top,right,top+298),scene)
        wrapped(draw,(margin,top+333),scene["detail"],right-margin,29,MUTE,False)
    else:
        wrapped(draw,(margin,239),scene["headline"],535,60)
        wrapped(draw,(margin,493),scene["detail"],545,27,MUTE,False)
        panel(draw,(664,179,1216,555),scene)
    y=995 if portrait else 643
    gap=7
    block=(right-margin-gap*(count-1))/count
    for i in range(count):
        left=margin+i*(block+gap)
        draw.rounded_rectangle((left,y,left+block,y+5),radius=2,fill=MUTE if i<=index else LINE)
    return img


def thumbnail(episode):
    portrait=episode["format"]=="short"
    w,h=(720,1280) if portrait else (1280,720)
    image=Image.new("RGB",(w,h),MINT)
    d=ImageDraw.Draw(image)
    brand(d,52,75)
    left=52
    y=207 if portrait else 191
    for word in episode["thumbnail"]:
        put(d,(left,y),word,89 if portrait else 86,INK,True,"lt")
        y+=109
    scene=episode["scenes"][0]
    box=(left,555,615,885) if portrait else (690,116,1228,593)
    panel(d,box,scene)
    return image


def tts_line(voice, line, path):
    stream=win32com.client.Dispatch("SAPI.SpFileStream")
    stream.Open(str(path),3)
    try:
        voice.AudioOutputStream=stream
        voice.Speak(line)
    finally:
        stream.Close()


def timestamp(t):
    ms=round(t*1000)
    return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"


def encode(episode_id, ffmpeg):
    ep=EPISODES[episode_id]
    portrait=ep["format"]=="short"
    OUT.mkdir(exist_ok=True)
    # Direct token selection also works where enumerating audio devices is unavailable.
    voice=win32com.client.Dispatch("SAPI.SpVoice")
    token=win32com.client.Dispatch("SAPI.SpObjectToken")
    token.SetId(os.getenv("PHONEWISE_VOICE_TOKEN",r"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech\Voices\Tokens\TTS_MS_EN-US_ZIRA_11.0"))
    voice.Voice=token
    voice.Rate=1 if portrait else 0
    captions=[]
    with tempfile.TemporaryDirectory(prefix=".render-", dir=HERE) as td:
        temp=Path(td)
        clock=0
        frames=0
        audio=None
        with contextlib.ExitStack() as stack:
            for i,scene in enumerate(ep["scenes"]):
                render_scene(scene,portrait,i,len(ep["scenes"])).save(temp/f"scene-{i}.png")
                scene_start=clock
                for text in scene["lines"]:
                    for phrase in re.split(r"(?<=[.!?])\s+",text):
                        path=temp/"voice.wav"
                        tts_line(voice,phrase,path)
                        with wave.open(str(path),"rb") as read:
                            if audio is None:
                                audio=stack.enter_context(wave.open(str(temp/"audio.wav"),"wb"))
                                audio.setparams(read.getparams())
                            samples=read.getnframes()
                            audio.writeframes(read.readframes(samples))
                            end=clock+samples/read.getframerate()
                            captions.append(f"{len(captions)+1}\n{timestamp(clock)} --> {timestamp(end)}\n{phrase}\n")
                            silence=round(.12*read.getframerate())
                            audio.writeframes(b"\0"*silence*read.getsampwidth()*read.getnchannels())
                            clock=end+silence/read.getframerate()
                stop=round(clock*FPS)
                subprocess.run([ffmpeg,"-hide_banner","-loglevel","error","-y","-loop","1","-framerate",str(FPS),"-i",str(temp/f"scene-{i}.png"),"-frames:v",str(stop-frames),"-vf","fade=t=in:d=0.13","-c:v","libx264","-threads","2","-pix_fmt","yuv420p","-preset","veryfast","-crf","23",str(temp/f"clip-{i}.mp4")],check=True)
                frames=stop
                print(episode_id,i+1,round(clock-scene_start,1),"s",flush=True)
        (temp/"clips.txt").write_text("\n".join(f"file 'clip-{i}.mp4'" for i in range(len(ep["scenes"]))),encoding="utf-8")
        srt=OUT/f"{episode_id}.srt"
        srt.write_text("\n".join(captions),encoding="utf-8")
        dest=OUT/f"{episode_id}.mp4"
        subprocess.run([ffmpeg,"-hide_banner","-loglevel","error","-y","-f","concat","-safe","1","-i",str(temp/"clips.txt"),"-i",str(temp/"audio.wav"),"-i",str(srt),"-map","0:v","-map","1:a","-map","2:s","-c:v","copy","-c:a","aac","-b:a","96k","-c:s","mov_text","-metadata:s:s:0","language=eng","-metadata","title="+ep["title"],"-movflags","+faststart",str(temp/"master.mp4")],check=True)
        shutil.copy2(temp/"master.mp4",dest)
        thumbnail(ep).save(OUT/f"{episode_id}.jpg",quality=91)
        print(f"{dest.name}  {clock:.1f} seconds",flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("episode",choices=[*EPISODES,"all"],default="all",nargs="?")
    parser.add_argument("--ffmpeg",default=shutil.which("ffmpeg") or os.getenv("FFMPEG"))
    args=parser.parse_args()
    if not args.ffmpeg:
        parser.error("Add FFmpeg to PATH or pass --ffmpeg with its executable path.")
    for key in (EPISODES if args.episode=="all" else [args.episode]):
        encode(key,args.ffmpeg)
