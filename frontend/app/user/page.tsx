"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { clearAuthSession, getAuthSession } from "../../lib/auth";

function UserContent() {
  const searchParams = useSearchParams();
  const userId = searchParams.get("userId") || "2";
  const [user, setUser] = useState<any>(null);
  const [mode, setMode] = useState<"text" | "image">("text");
  const [tipText, setTipText] = useState("predica");
  const [tema, setTema] = useState("");
  const [resultText, setResultText] = useState("");
  const [resultImage, setResultImage] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const session = getAuthSession();
    if (!session) {
      window.location.replace("/");
      return;
    }
    fetch(`http://localhost:3001/api/user/${userId}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
      .then((res) => {
        if (res.status === 401 || res.status === 403) {
          clearAuthSession();
          window.location.replace("/");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data) setUser(data);
      });
  }, [userId]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const session = getAuthSession();
    if (!session) {
      window.location.replace("/");
      return;
    }
    setLoading(true);
    setCopied(false);
    try {
      const payloadTip = mode === "image" ? "imagine" : tipText;
      const res = await fetch("http://localhost:3001/api/user/generate-ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ userId: Number(userId), tip_text: payloadTip, tema }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.type === "image" || mode === "image") {
          setResultImage(data.imageUrl || data.rezultat);
          setResultText("");
        } else {
          setResultText(data.rezultat || data.text || "");
          setResultImage("");
        }
        setUser((prev: any) => ({ ...prev, credite_disponibile: data.crediteRamase }));
      } else {
        alert(data.message || "Eroare la generare.");
      }
    } catch {
      alert("Eroare de conexiune cu serverul NestJS (port 3001).");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!resultText) return;
    navigator.clipboard.writeText(resultText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!user) return <div className="min-h-screen bg-[#09090b] text-[#d4af37] p-10">Se încarcă panoul...</div>;

  return (
    <div className="min-h-screen bg-[#09090b] text-slate-50 py-10 px-6 font-sans">
      <div className="max-w-6xl mx-auto">
        {/* TOP HEADER */}
        <div className="flex flex-wrap justify-between items-center gap-4 border-b-2 border-[#d4af37] pb-6 mb-8">
          <div>
            <span className="text-[#d4af37] text-xs font-extrabold uppercase tracking-[0.2em]">
              ✝ Platforma SaaS Eternis
            </span>
            <h1 className="text-3xl md:text-4xl font-serif font-bold text-white mt-1">
              Studio AI Parohie / Preot
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              Conectat ca: <strong className="text-white">{user.email_utilizator}</strong>
              {user.abonamente?.nume_plan && (
                <span className="ml-2 bg-[#d4af37]/15 text-[#fef08a] border border-[#d4af37]/40 px-2.5 py-0.5 rounded-full text-xs font-bold">
                  {user.abonamente.nume_plan}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-[#121215] text-[#fef08a] border border-[#d4af37]/60 px-4 py-2.5 rounded-xl text-sm font-extrabold">
              ✨ {user.credite_disponibile} Credite AI
            </div>
            <Link
              href={`/credits?userId=${userId}`}
              className="bg-gradient-to-r from-[#d4af37] to-[#aa7c11] text-black px-5 py-2.5 rounded-xl text-sm font-black uppercase tracking-wider hover:opacity-95 transition shadow-lg"
            >
              💎 Upgrade Plan
            </Link>
            <button
              type="button"
              onClick={() => {
                clearAuthSession();
                window.location.replace("/");
              }}
              className="text-red-400 hover:text-red-300 font-bold px-4 py-2.5 rounded-xl hover:bg-red-950/30 transition cursor-pointer"
            >
              🚪 Deconectare
            </button>
          </div>
        </div>

        {/* GRID 2 COLOANE: STANGA FORMULAR / DREAPTA PREVIEW REZULTAT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* COLOANA STANGA (5/12) - CONFIGURARE */}
          <div className="lg:col-span-5 bg-[#121215] border border-zinc-800 p-7 rounded-2xl shadow-2xl">
            <h2 className="text-xl font-serif font-bold text-white mb-1">⚙️ Configurare Generator AI</h2>
            <p className="text-zinc-400 text-xs mb-6">
              Alege modul de generare: <strong className="text-[#fef08a]">Text (1 credit)</strong> sau{" "}
              <strong className="text-[#fef08a]">Imagine (2 credite)</strong>.
            </p>

            {/* TABS TEXT / IMAGINE */}
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#09090b] border border-zinc-800 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => setMode("text")}
                className={`py-2.5 rounded-lg text-sm font-extrabold transition cursor-pointer ${
                  mode === "text"
                    ? "bg-[#d4af37] text-black shadow"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                📝 Text Pastoral
              </button>
              <button
                type="button"
                onClick={() => setMode("image")}
                className={`py-2.5 rounded-lg text-sm font-extrabold transition cursor-pointer ${
                  mode === "image"
                    ? "bg-[#d4af37] text-black shadow"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                🖼️ Imagine AI
              </button>
            </div>

            <form onSubmit={handleGenerate} className="space-y-5">
              {mode === "text" ? (
                <div>
                  <label className="block mb-2 text-zinc-200 font-semibold text-sm">Tip document:</label>
                  <select
                    value={tipText}
                    onChange={(e) => setTipText(e.target.value)}
                    className="w-full p-3.5 rounded-xl border border-zinc-700 bg-[#09090b] text-white focus:border-[#d4af37] focus:outline-none"
                  >
                    <option value="predica">Predică Duminicală / Sărbătoare</option>
                    <option value="necrolog">Cuvânt de Rămas Bun / Necrolog</option>
                    <option value="anunt">Anunț Parohial / Activitate</option>
                  </select>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#09090b] border border-[#d4af37]/30 text-xs text-zinc-300">
                  🎨 Stil vizual: <strong className="text-[#fef08a]">Artă Sacră / Vitraliu & Lumină Aurie</strong> — ideal pentru afișe de hram, invitații sau ilustrații parohiale.
                </div>
              )}

              <div>
                <label className="block mb-2 text-zinc-200 font-semibold text-sm">
                  {mode === "text" ? "Tema sau ideile principale:" : "Descrierea imaginii dorite:"}
                </label>
                <textarea
                  rows={4}
                  value={tema}
                  onChange={(e) => setTema(e.target.value)}
                  placeholder={
                    mode === "text"
                      ? 'ex: "Pilda Fiului Risipitor" sau "Anunț sfințire biserică duminică ora 10:00"'
                      : 'ex: "Biserică din lemn la răsărit cu raze aurii și porumbei albi"'
                  }
                  required
                  className="w-full p-3.5 rounded-xl border border-zinc-700 bg-[#09090b] text-white focus:border-[#d4af37] focus:outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-[#d4af37] to-[#aa7c11] text-black font-black py-4 rounded-xl uppercase tracking-wider hover:opacity-95 transition cursor-pointer shadow-lg"
              >
                {loading
                  ? "⏳ Se generează cu AI..."
                  : mode === "text"
                  ? "✨ Generează Text (-1 Credit)"
                  : "🖼️ Generează Imagine (-2 Credite)"}
              </button>
            </form>
          </div>

          {/* COLOANA DREAPTA (7/12) - REZULTAT LIVE */}
          <div className="lg:col-span-7 bg-[#121215] border border-zinc-800 p-7 rounded-2xl shadow-2xl min-h-[430px] flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center border-b border-zinc-800 pb-4 mb-5">
                <h2 className="text-xl font-serif font-bold text-[#fef08a]">
                  {resultImage ? "🖼️ Imagine Generată AI" : "📄 Previzualizare Rezultat"}
                </h2>
                {resultText && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="bg-zinc-800 hover:bg-[#d4af37] hover:text-black text-zinc-200 text-xs font-bold px-3.5 py-2 rounded-lg transition cursor-pointer"
                  >
                    {copied ? "✓ Copiat!" : "📋 Copiază Textul"}
                  </button>
                )}
                {resultImage && (
                  <a
                    href={resultImage}
                    download="ilustratie-eternis.svg"
                    rel="noreferrer"
                    className="bg-zinc-800 hover:bg-[#d4af37] hover:text-black text-zinc-200 text-xs font-bold px-3.5 py-2 rounded-lg transition"
                  >
                    ⬇ Descarcă Imaginea
                  </a>
                )}
              </div>

              {resultText ? (
                <div className="p-6 bg-[#09090b] border border-[#d4af37]/50 rounded-xl">
                  <p className="whitespace-pre-line text-zinc-100 leading-relaxed text-base">{resultText}</p>
                </div>
              ) : resultImage ? (
                <div className="rounded-xl overflow-hidden border-2 border-[#d4af37] bg-[#09090b]">
                  <img
                    src={resultImage}
                    alt={tema}
                    className="w-full h-auto max-h-[460px] object-cover block"
                  />
                </div>
              ) : (
                <div className="h-[310px] border-2 border-dashed border-zinc-800 rounded-xl flex flex-col items-center justify-center text-center p-8 text-zinc-500">
                  <div className="text-4xl mb-3">✨</div>
                  <p className="font-semibold text-zinc-400">Niciun conținut generat încă</p>
                  <p className="text-xs mt-1 max-w-sm">
                    Completează tema în panoul din stânga și apasă pe butonul de generare pentru a crea o predică, un anunț sau o imagine sacră.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-zinc-800/80 flex justify-between items-center text-xs text-zinc-500">
              <span>Toate generările se salvează automat în istoricul parohiei.</span>
              <span className="text-[#d4af37] font-semibold">Eternis AI Engine</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UserPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#09090b] text-[#d4af37] p-10">Se încarcă...</div>}>
      <UserContent />
    </Suspense>
  );
}

