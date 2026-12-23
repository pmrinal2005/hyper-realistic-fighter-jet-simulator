import lzma,re,subprocess,sys,os
P={}
cur={}
for line in lzma.open("Packages.xz","rt"):
    if line=="\n":
        if cur: P[cur["Package"]]=cur
        cur={}
    elif line[0]!=" ":
        k,v=line.rstrip("\n").split(": ",1) if ": " in line else (line.strip().rstrip(":"),"")
        cur[k]=v
want="libnspr4 libnss3 libatk1.0-0 libatk-bridge2.0-0 libdbus-1-3 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libxkbcommon0 libasound2 libatspi2.0-0 fonts-liberation fonts-dejavu-core fontconfig-config fontconfig libfontconfig1 libcups2 libcairo2 libpango-1.0-0 libx11-6 libxext6 libxcb1".split()
have=set(l.split()[1].split(":")[0] for l in subprocess.run(["dpkg","-l"],capture_output=True,text=True).stdout.splitlines() if l.startswith("ii"))
seen=set(); q=list(want); out=[]
while q:
    n=q.pop()
    if n in seen: continue
    seen.add(n)
    if n in have or n not in P: continue
    out.append(P[n]["Filename"])
    for d in re.split(r",\s*",P[n].get("Depends","")):
        d=re.split(r"[ :|(]",d.strip())[0]
        if d: q.append(d)
print(len(out)); open("urls","w").write("\n".join("http://deb.debian.org/debian/"+u for u in out))
