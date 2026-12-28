import json,subprocess,sys,os
S=os.path.dirname(os.path.abspath(__file__)); SRC="/Users/domi/Downloads/FS Dez"
FILES={b:[f for f in os.listdir(SRC) if f.startswith("IMG_"+b)][0] for b in "4767 4769 4771 4773 4794 4778 4781 4787 4790 4780".split()}
VIDEOS={
 "video1-keine-90":[("4767",0.10,4.72),("4771",0.70,6.05),("4769",0.80,5.28),("4794",0.20,6.30),("4778",0.78,5.70)],
 "video2-15-20-jahre":[("4781",0.22,6.71),("4787",0.40,6.93),("4790",0.45,6.30),("4780",0.40,4.45)],
}
END_HOLD=0.5
END_BG={"video1-keine-90":"kueche-dunkel-insel.webp","video2-15-20-jahre":"kueche-landhaus-modern.webp"}  # Endkarten-Hintergrund (Küche, nie Felix)
# Hintergrundmusik (CC0, freesound.org/s/629161, „Spacey Lofi Loop 90 BPM“ von holizna; Quelle music/QUELLEN.md)
# Gewählt 08.12.2026 nach Messung: kaum Höhen (>4 kHz −58 LUFS), geringe Dynamik (LRA 2,9), weichste Transienten der ruhigen Kandidaten.
REPO=os.path.abspath(f"{S}/../../..")
MUSIK=os.environ.get("KK_MUSIK") or next(p for p in (f"{REPO}/music/lofi-spacey-holizna.mp3","/Users/domi/Marketing-Maschine/music/lofi-spacey-holizna.mp3") if os.path.exists(p))
MUSIK_LUFS=-33.0   # Musik-Grundpegel (Sprache ca. −17 LUFS); unter der Stimme ca. 4–5 dB geduckt → Musik ca. 20 dB unter der Sprache
MUSIK_IN,MUSIK_OUT,LOOP_XF=0.5,1.5,1.0
os.makedirs(f"{S}/fonts",exist_ok=True); os.makedirs(f"{S}/build",exist_ok=True)
if not os.path.exists(f"{S}/fonts/Inter-ExtraBold.ttf"):
    import shutil; shutil.copy(next(p for p in (f"{REPO}/spots/elite-tattoo/fonts/Inter-ExtraBold.ttf","/Users/domi/Marketing-Maschine/spots/elite-tattoo/fonts/Inter-ExtraBold.ttf") if os.path.exists(p)),f"{S}/fonts/")
if not all(os.path.exists(f"{S}/end/{n}.png") for n in ("video1-keine-90","video2-15-20-jahre")):
    subprocess.run(["node",f"{S}/end/shot.mjs"],cwd=REPO,check=True)  # Endkarten-PNG aus end/card.html
def lufs(f):
    r=subprocess.run(["ffmpeg","-nostats","-i",f,"-af","ebur128","-f","null","-"],capture_output=True,text=True).stderr
    import re; return float(re.findall(r"I:\s+(-?[\d.]+) LUFS",r)[-1])
def musikbett(total,out):
    """Musik auf Länge total (s): bei Bedarf mit acrossfade geloopt, auf MUSIK_LUFS gepegelt, Ein-/Ausblendung."""
    md=float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",MUSIK],capture_output=True,text=True).stdout)
    n=1
    while n*md-(n-1)*LOOP_XF<total: n+=1
    ins=[]; [ins.extend(["-i",MUSIK]) for _ in range(n)]
    if n==1: fc="[0:a]aresample=48000,aformat=channel_layouts=stereo[m0]"
    else:
        fc="".join(f"[{k}:a]aresample=48000,aformat=channel_layouts=stereo[i{k}];" for k in range(n))
        prev="i0"
        for k in range(1,n): fc+=f"[{prev}][i{k}]acrossfade=d={LOOP_XF}:c1=tri:c2=tri[x{k}];"; prev=f"x{k}"
        fc+=f"[{prev}]anull[m0]"
    tmp=f"{S}/build/_musik_roh.wav"
    subprocess.run(["ffmpeg","-v","error","-y",*ins,"-filter_complex",fc+f";[m0]atrim=0:{total:.3f}[m]","-map","[m]","-c:a","pcm_s16le",tmp],check=True)
    g=MUSIK_LUFS-lufs(tmp)
    subprocess.run(["ffmpeg","-v","error","-y","-i",tmp,"-af",f"volume={g:.2f}dB,afade=t=in:d={MUSIK_IN},afade=t=out:st={total-MUSIK_OUT:.3f}:d={MUSIK_OUT}","-c:a","pcm_s16le",out],check=True)
FIX={"Oberheit":"Oberhaid","FAS":"FS","Kreativküche":"Kreativ Küchen","0815":"08/15"}
def words(b,a,e):
    d=json.load(open(f"{S}/tx/IMG_{b}.json")); out=[]
    for s in d["segments"]:
        for w in s["words"]:
            t=w["word"].strip(); 
            if not t: continue
            st,en=max(w["start"],a),min(w["end"],e)
            for k,v in FIX.items(): t=t.replace(k,v)
            if t in ("%","%,","%.") or t.startswith("-"):  # an vorheriges Wort hängen
                out[-1]["t"]+=(" "+t if t.startswith("%") else t); out[-1]["e"]=en; continue
            out.append({"t":t,"s":st,"e":en})
    if b=="4790": # „FS Kreativ Küchen“ (Whisper: FAS Kreativküche)
        pass
    return out
CH={
"4767":["Du willst auch","90 % Rabatt","auf deine neue Küche?","Scroll weiter."],
"4769":["Wenn dir Qualität","auch wichtiger ist","wie irgendwelche","Fake-Rabatte,","dann komm zu mir."],
"4771":["Bei mir gibt es","keine 90 % Rabatt,","sondern 100 %","Qualität und Service."],
"4773":["Bei mir gibt es","keine Fake-Aktionen","oder so Kram,","sondern du kriegst","bei mir ehrliche,","offene, direkte","Beratung."],
"4794":["Ich bin Felix","von FS Kreativ Küchen","in Oberhaid","und ich würde mich","sehr freuen,","deine neue Küche","mit dir umzusetzen."],
"4778":["Vereinbare jetzt","deinen kostenlosen","Planungstermin","und überzeug dich","einfach selbst."],
"4781":["Du kaufst eine Küche","für die nächsten","15 bis 20 Jahre.","Wieso solltest du","dich dann mit einer","08/15-Beratung","zufriedengeben?"],
"4787":["Keine Planung","am Fließband,","nichts von der Stange,","sondern eine Küche,","die auf dich,","deine Wünsche,","dein Budget","zugeschnitten ist."],
"4790":["Ich bin Felix","von FS Kreativ_Küchen","in Oberhaid","und ich würde","mich freuen,","deine neue Küche","für dich zu planen."],
"4780":["Vereinbare jetzt","deinen kostenlosen","Planungstermin","und überzeug dich","einfach selbst."],
}
import wave,array,math
def onset(b,a,e):
    w=wave.open(f"{S}/wav/IMG_{b}.wav");sr=w.getframerate();x=array.array('h',w.readframes(w.getnframes()))
    n=int(sr*0.02);i0=int(a*sr);run=0
    for i in range(i0,int(e*sr)-n,n):
        db=10*math.log10(sum(v*v for v in x[i:i+n])/n+1e-9)-90.3
        run=run+1 if db>-38 else 0
        if run==3: return (i-2*n)/sr
    return a
def manual(b,ws):
    res=[];i=0
    for c in CH[b]:
        toks=[]
        for t in c.split():
            if t=="%": toks[-1]+=" %"
            else: toks.append(t)
        grp=[]
        for t in toks:
            w=dict(ws[i]); w["t"]=t.replace("_"," "); grp.append(w); i+=1
        res.append(grp)
    assert i==len(ws),(b,i,len(ws),[w["t"] for w in ws])
    return res
def chunks(ws):
    res=[];cur=[]
    for w in ws:
        cur.append(w)
        txt=" ".join(x["t"] for x in cur)
        if w["t"][-1] in ",.?!" or len(cur)>=3 or len(txt)>=17:
            res.append(cur);cur=[]
    if cur: res.append(cur)
    return res
def ts(t):
    h=int(t//3600);m=int(t%3600//60);s=t%60
    return f"{h}:{m:02d}:{s:05.2f}"
HEAD="""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter ExtraBold,86,&H00FFFFFF,&H00FFFFFF,&H30161412,&H00000000,0,0,0,0,100,100,0,0,3,16,0,2,110,110,560,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
HL="&H0072B8E9&"  # warmes Gold (#E9B872), BGR
def build(name,clips):
    parts=[];off=0;ev=[]
    for i,(b,a,e) in enumerate(clips):
        p=f"{S}/build/{name}_{i}.mov"; dur=e-a
        last=i==len(clips)-1
        vf="scale=1080:1920:flags=lanczos,fps=30,format=yuv420p,tpad=stop_mode=clone:stop_duration="+str(END_HOLD+0.3 if last else 0.3)
        tlen=dur+(END_HOLD if last else 0)
        af=f"aresample=48000,highpass=f=80,afftdn=nf=-28,loudnorm=I=-16:TP=-2:LRA=7,aresample=48000,afade=t=in:d=0.04,afade=t=out:st={dur-0.06:.2f}:d=0.06"+",apad"
        subprocess.run(["ffmpeg","-v","error","-y","-ss",str(a),"-to",str(e),"-i",f"{SRC}/{FILES[b]}","-vf",vf,"-af",af,"-c:v","libx264","-crf","17","-preset","medium","-c:a","pcm_s16le","-ac","2","-t",f"{tlen:.3f}",p],check=True)
        ws=words(b,a,e)
        on=onset(b,a,e); ws[0]["s"]=on  # erstes Wort = gemessener Sprechbeginn
        cs=manual(b,ws)
        for j,c in enumerate(cs):
            cs_start=c[0]["s"]-a+off-(0.1 if j==0 else 0)
            nxt=(cs[j+1][0]["s"]-a+off) if j+1<len(cs) else min(c[-1]["e"]-a+off+0.35, off+dur+(END_HOLD if last else 0))
            if j+1<len(cs) and nxt-(c[-1]["e"]-a+off)>0.5: nxt=c[-1]["e"]-a+off+0.35
            for k,w in enumerate(c):
                ws_=cs_start if k==0 else max(w["s"]-a+off,cs_start)
                we=(c[k+1]["s"]-a+off) if k+1<len(c) else nxt
                txt=" ".join((("{\\c"+HL+"}"+x["t"]+"{\\c&H00FFFFFF&}") if m==k else x["t"]) for m,x in enumerate(c))
                ev.append(f"Dialogue: 0,{ts(ws_)},{ts(we)},Cap,,0,0,0,,{txt}")
        parts.append(p)
        vd=float(subprocess.run(["ffprobe","-v","error","-select_streams","v:0","-show_entries","stream=duration","-of","csv=p=0",p],capture_output=True,text=True).stdout)
        ad=float(subprocess.run(["ffprobe","-v","error","-select_streams","a:0","-show_entries","stream=duration","-of","csv=p=0",p],capture_output=True,text=True).stdout)
        print(f"  {b}: Bild {vd:.3f} Ton {ad:.3f} soll {tlen:.3f} Sprechbeginn {on-a:.2f}")
        off+=max(vd,ad)
    lst=f"{S}/build/{name}.txt"; open(lst,"w").write("".join(f"file '{p}'\n" for p in parts))
    raw=f"{S}/build/{name}_roh.mov"
    ins=[]; 
    for q in parts: ins+=["-i",q]
    fc="".join(f"[{k}:v][{k}:a]" for k in range(len(parts)))+f"concat=n={len(parts)}:v=1:a=1[v][a]"
    subprocess.run(["ffmpeg","-v","error","-y",*ins,"-filter_complex",fc,"-map","[v]","-map","[a]","-c:v","libx264","-crf","15","-preset","medium","-c:a","pcm_s16le",raw],check=True)
    # Endkarte: Küchenbild weichgezeichnet + Logo/Text/CTA, Überblendung 0,4 s
    ENDK=3.0; XF=0.4
    rd=float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",raw],capture_output=True,text=True).stdout)
    last=f"{S}/build/{name}_last.png"; card=f"{S}/end/{name}.png"; endc=f"{S}/build/{name}_end.mov"
    # Grundregel 08.12.2026: kein Standbild von Felix auf der Endkarte -> Küchenbild (Landingpage-Foto) unscharf als Hintergrund
    kbild=f"{REPO}/landingpages/kreativ-kuechen/img/{END_BG[name]}"
    subprocess.run(["ffmpeg","-v","error","-y","-i",kbild,"-vf","scale=-2:1920:flags=lanczos,crop=1080:1920","-frames:v","1","-update","1",last],check=True)
    subprocess.run(["ffmpeg","-v","error","-y","-loop","1","-t",str(ENDK),"-i",last,"-loop","1","-t",str(ENDK),"-i",card,"-f","lavfi","-t",str(ENDK),"-i","aevalsrc=0.05*(sin(2*PI*261.63*t)+0.8*sin(2*PI*392*t)+0.6*sin(2*PI*523.25*t)+0.4*sin(2*PI*659.26*t))*exp(-0.7*t)*min(1\\,t/0.03):s=48000:c=stereo",
      "-filter_complex","[0:v]scale=1080:1920,boxblur=22:2,eq=brightness=-0.40:saturation=0.7,fps=30[bg];[1:v]format=rgba,fade=t=in:st=0.25:d=0.45:alpha=1[c];[bg][c]overlay=0:0:format=auto,format=yuv420p[v]",
      "-map","[v]","-map","2:a","-c:v","libx264","-crf","15","-c:a","pcm_s16le","-t",str(ENDK),endc],check=True)
    raw2=f"{S}/build/{name}_roh2.mov"
    subprocess.run(["ffmpeg","-v","error","-y","-i",raw,"-i",endc,"-filter_complex",f"[0:v]fps=30,settb=AVTB[a0];[1:v]fps=30,settb=AVTB[a1];[a0][a1]xfade=transition=fade:duration={XF}:offset={rd-XF:.3f},format=yuv420p[v];[1:a]adelay={int((rd-XF)*1000)}|{int((rd-XF)*1000)}[e];[0:a]apad[p];[p][e]amix=inputs=2:duration=first:normalize=0[a]",
      "-map","[v]","-map","[a]","-t",f"{rd+ENDK-XF:.3f}","-c:v","libx264","-crf","15","-c:a","pcm_s16le",raw2],check=True)
    # Musikbett unter Sprache + Akkord, unter der Stimme per sidechaincompress geduckt
    total=rd+ENDK-XF; mus=f"{S}/build/{name}_musik.wav"; musikbett(total,mus)
    raw3=f"{S}/build/{name}_roh3.mov"
    subprocess.run(["ffmpeg","-v","error","-y","-i",raw2,"-i",mus,"-filter_complex",
      "[0:a]asplit=2[sp][sc];[1:a][sc]sidechaincompress=threshold=0.04:ratio=2:attack=30:release=450:knee=4:makeup=1[md];[sp][md]amix=inputs=2:duration=first:normalize=0[a]",
      "-map","0:v","-map","[a]","-c:v","copy","-c:a","pcm_s16le",raw3],check=True)
    raw=raw3; off+=ENDK-XF
    evs="\n".join(ev)+"\n"
    os.makedirs(f"{S}/out/{name}",exist_ok=True)
    for fmt,resy,mv,crop in (("reel",1920,700,None),("feed",1350,210,"crop=1080:1350:0:230")):
        a2=f"{S}/build/{name}_{fmt}.ass"
        open(a2,"w").write(HEAD.replace("PlayResY: 1920",f"PlayResY: {resy}").replace(",110,110,560,1",f",110,110,{mv},1")+evs)
        vf=(crop+"," if crop else "")+f"ass={a2}:fontsdir={S}/fonts"
        out=f"{S}/out/{name}/{fmt}.mp4"
        subprocess.run(["ffmpeg","-v","error","-y","-i",raw,"-vf",vf,"-af","loudnorm=I=-14:TP=-1.5:LRA=11","-c:v","libx264","-crf","20","-preset","slow","-profile:v","high","-pix_fmt","yuv420p","-movflags","+faststart","-c:a","aac","-b:a","160k","-ar","48000",out],check=True)
        subprocess.run(["ffmpeg","-v","error","-y","-ss","0.6","-i",out,"-frames:v","1","-q:v","3",f"{S}/out/{name}/{'cover' if fmt=='reel' else 'cover-feed'}.jpg"],check=True)
    print(name,round(off+END_HOLD,2),"s")
for n in (sys.argv[1:] or VIDEOS): build(n,VIDEOS[n])
