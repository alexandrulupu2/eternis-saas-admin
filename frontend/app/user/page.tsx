"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { clearAuthSession, getAuthSession } from "../../lib/auth";

function UserContent() {
  const searchParams = useSearchParams();
  const userId = searchParams.get("userId") || "2";
  const [user, setUser] = useState<any>(null);
  const [mode, setMode] = useState<"text" | "image" | "funerar">("text");
  const [tipText, setTipText] = useState("predica");
  const [tema, setTema] = useState("");
  const [resultText, setResultText] = useState("");
  const [resultImage, setResultImage] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Date catalog & programari funerare (tabelele clienti, decedati, cimitir, servicii, programari)
  const [catalog, setCatalog] = useState<any>({ cimitire: [], servicii: [] });
  const [programari, setProgramari] = useState<any[]>([]);
  const [funerarMsg, setFunerarMsg] = useState("");
  const [formFunerar, setFormFunerar] = useState({
    nume_client: "",
    prenume_client: "",
    telefon_client: "",
    adresa_client: "",
    nume_decedat: "",
    prenume_decedat: "",
    data_nastere_decedat: "",
    data_deces: "",
    id_cimitir: "",
    data_inmormantare: "",
    observatii: "",
    serviciiIds: [] as number[],
  });

  const loadData = async (token: string) => {
    const headers = { Authorization: `Bearer ${token}` };
    const [uRes, catRes, progRes] = await Promise.all([
      fetch(`http://localhost:3001/api/user/${userId}`, { headers }),
      fetch("http://localhost:3001/api/funerare/catalog", { headers }),
      fetch(`http://localhost:3001/api/user/${userId}/programari`, { headers }),
    ]);

    if (uRes.status === 401 || uRes.status === 403) {
      clearAuthSession();
      window.location.replace("/");
      return;
    }

    const uData = await uRes.json();
    setUser(uData);

    if (catRes.ok) {
      const catData = await catRes.json();
      setCatalog(catData);
      if (catData.cimitire?.[0] && !formFunerar.id_cimitir) {
        setFormFunerar((prev) => ({ ...prev, id_cimitir: String(catData.cimitire[0].id_cimitir) }));
      }
    }
    if (progRes.ok) {
      setProgramari(await progRes.json());
    }
  };

  useEffect(() => {
    const session = getAuthSession();
    if (!session) {
      window.location.replace("/");
      return;
    }
    loadData(session.token);
  }, [userId]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const session = getAuthSession();
    if (!session) return;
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

  const toggleServiciu = (id: number) => {
    setFormFunerar((prev) => ({
      ...prev,
      serviciiIds: prev.serviciiIds.includes(id)
        ? prev.serviciiIds.filter((s) => s !== id)
        : [...prev.serviciiIds, id],
    }));
  };

  const handleTrimiteProgramare = async (e: React.FormEvent) => {
    e.preventDefault();
    const session = getAuthSession();
    if (!session) return;
    setLoading(true);
    setFunerarMsg("");
    try {
      const res = await fetch("http://localhost:3001/api/user/programare", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ userId: Number(userId), ...formFunerar }),
      });
      const data = await res.json();
      if (data.success) {
        setFunerarMsg("✓ Datele persoanei decedate și programarea au fost trimise către parohie!");
        loadData(session.token);
      } else {
        alert(data.message || "Eroare la salvare.");
      }
    } catch {
      alert("Eroare de conexiune cu serverul.");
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
              Portal Familie & Studio AI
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

        {/* TABS PRINCIPALE */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-2 bg-[#121215] border border-zinc-800 rounded-2xl mb-8">
          <button
            type="button"
            onClick={() => setMode("funerar")}
            className={`py-3 px-4 rounded-xl text-sm font-extrabold transition cursor-pointer ${
              mode === "funerar" ? "bg-[#d4af37] text-black shadow" : "text-zinc-300 hover:text-white"
            }`}
          >
            🕊️ Trimite Detalii Înmormântare
          </button>
          <button
            type="button"
            onClick={() => setMode("text")}
            className={`py-3 px-4 rounded-xl text-sm font-extrabold transition cursor-pointer ${
              mode === "text" ? "bg-[#d4af37] text-black shadow" : "text-zinc-300 hover:text-white"
            }`}
          >
            📝 Generează Necrolog / Text AI
          </button>
          <button
            type="button"
            onClick={() => setMode("image")}
            className={`py-3 px-4 rounded-xl text-sm font-extrabold transition cursor-pointer ${
              mode === "image" ? "bg-[#d4af37] text-black shadow" : "text-zinc-300 hover:text-white"
            }`}
          >
            🖼️ Generează Ilustrație AI
          </button>
        </div>

        {mode === "funerar" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* FORMULAR COMPLETARE DETALII DECEDAT & PROGRAMARE */}
            <form
              onSubmit={handleTrimiteProgramare}
              className="lg:col-span-7 bg-[#121215] border border-zinc-800 p-7 rounded-2xl shadow-2xl space-y-5"
            >
              <h2 className="text-xl font-serif font-bold text-[#fef08a]">
                🕊️ Înregistrare Persoană Decedată & Programare Slujbă
              </h2>
              <p className="text-xs text-zinc-400">
                Completează datele aparținătorului, datele defunctului și serviciile dorite. Cererea ajunge direct la preot / administrator.
              </p>

              {funerarMsg && (
                <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-sm font-semibold">
                  {funerarMsg}
                </div>
              )}

              <div className="border-t border-zinc-800 pt-4">
                <h3 className="text-sm font-bold text-[#d4af37] mb-3">1. Date Aparținător (Client)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Nume aparținător"
                    value={formFunerar.nume_client}
                    onChange={(e) => setFormFunerar({ ...formFunerar, nume_client: e.target.value })}
                    className="p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                  />
                  <input
                    required
                    placeholder="Prenume aparținător"
                    value={formFunerar.prenume_client}
                    onChange={(e) => setFormFunerar({ ...formFunerar, prenume_client: e.target.value })}
                    className="p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                  />
                  <input
                    required
                    placeholder="Telefon contact (ex: 07xx...)"
                    value={formFunerar.telefon_client}
                    onChange={(e) => setFormFunerar({ ...formFunerar, telefon_client: e.target.value })}
                    className="p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                  />
                  <input
                    placeholder="Adresă domiciliu"
                    value={formFunerar.adresa_client}
                    onChange={(e) => setFormFunerar({ ...formFunerar, adresa_client: e.target.value })}
                    className="p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                  />
                </div>
              </div>

              <div className="border-t border-zinc-800 pt-4">
                <h3 className="text-sm font-bold text-[#d4af37] mb-3">2. Date Persoană Decedată</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Nume defunct"
                    value={formFunerar.nume_decedat}
                    onChange={(e) => setFormFunerar({ ...formFunerar, nume_decedat: e.target.value })}
                    className="p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                  />
                  <input
                    required
                    placeholder="Prenume defunct"
                    value={formFunerar.prenume_decedat}
                    onChange={(e) => setFormFunerar({ ...formFunerar, prenume_decedat: e.target.value })}
                    className="p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                  />
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Data nașterii (opțional):</label>
                    <input
                      type="date"
                      value={formFunerar.data_nastere_decedat}
                      onChange={(e) => setFormFunerar({ ...formFunerar, data_nastere_decedat: e.target.value })}
                      className="w-full p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Data decesului *:</label>
                    <input
                      type="date"
                      required
                      value={formFunerar.data_deces}
                      onChange={(e) => setFormFunerar({ ...formFunerar, data_deces: e.target.value })}
                      className="w-full p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-zinc-800 pt-4">
                <h3 className="text-sm font-bold text-[#d4af37] mb-3">3. Cimitir, Data Înmormântării & Servicii</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Cimitir ales *:</label>
                    <select
                      required
                      value={formFunerar.id_cimitir}
                      onChange={(e) => setFormFunerar({ ...formFunerar, id_cimitir: e.target.value })}
                      className="w-full p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                    >
                      {catalog.cimitire?.map((c: any) => (
                        <option key={c.id_cimitir} value={c.id_cimitir}>
                          {c.oras?.nume_oras} — {c.adresa} ({c.locuri_vacante} locuri)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Data dorită pentru înmormântare *:</label>
                    <input
                      type="date"
                      required
                      value={formFunerar.data_inmormantare}
                      onChange={(e) => setFormFunerar({ ...formFunerar, data_inmormantare: e.target.value })}
                      className="w-full p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                    />
                  </div>
                </div>

                <label className="block text-xs text-zinc-400 mb-2">Selectează serviciile funerare / bisericești:</label>
                <div className="space-y-2 mb-3">
                  {catalog.servicii?.map((s: any) => (
                    <label
                      key={s.id_serviciu}
                      className="flex items-center justify-between p-3 rounded-xl border border-zinc-800 bg-[#09090b] cursor-pointer hover:border-[#d4af37]/50"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-zinc-200">
                        <input
                          type="checkbox"
                          checked={formFunerar.serviciiIds.includes(s.id_serviciu)}
                          onChange={() => toggleServiciu(s.id_serviciu)}
                          className="accent-[#d4af37]"
                        />
                        {s.nume_serviciu}
                      </span>
                      <span className="text-xs font-bold text-[#fef08a]">{Number(s.pret_serviciu)} RON</span>
                    </label>
                  ))}
                </div>

                <textarea
                  rows={2}
                  placeholder="Observații suplimentare pentru preot (ex: ora dorită, capelă, detalii slujbă)..."
                  value={formFunerar.observatii}
                  onChange={(e) => setFormFunerar({ ...formFunerar, observatii: e.target.value })}
                  className="w-full p-3 rounded-xl border border-zinc-700 bg-[#09090b] text-white text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-[#d4af37] to-[#aa7c11] text-black font-black py-4 rounded-xl uppercase tracking-wider hover:opacity-95 transition cursor-pointer shadow-lg"
              >
                {loading ? "⏳ Se trimit datele..." : "🕊️ Trimite Detaliile către Parohie"}
              </button>
            </form>

            {/* COLOANA DREAPTA: ISTORIC PROGRAMARI TRIMISE DE ACEST USER */}
            <div className="lg:col-span-5 bg-[#121215] border border-zinc-800 p-7 rounded-2xl shadow-2xl">
              <h2 className="text-xl font-serif font-bold text-[#fef08a] mb-4">
                📋 Programările Mele ({programari.length})
              </h2>
              {programari.length === 0 ? (
                <p className="text-sm text-zinc-500">Nu ai trimis încă nicio solicitare de înmormântare.</p>
              ) : (
                <div className="space-y-4">
                  {programari.map((p: any) => (
                    <div key={p.id_programare} className="p-4 rounded-xl bg-[#09090b] border border-zinc-800 space-y-1.5">
                      <div className="flex justify-between items-center">
                        <strong className="text-white">
                          {p.decedati?.nume_decedat} {p.decedati?.prenume_decedat}
                        </strong>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${
                            (p.status || 'NOU') === 'TERMINAT'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                              : (p.status || 'NOU') === 'IN_PRELUCRARE'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                              : 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                          }`}>
                            {(p.status || 'NOU') === 'TERMINAT'
                              ? '✅ Terminat'
                              : (p.status || 'NOU') === 'IN_PRELUCRARE'
                              ? '⏳ În prelucrare'
                              : '🆕 Nou'}
                          </span>
                          <span className="text-xs bg-[#d4af37]/20 text-[#fef08a] px-2.5 py-0.5 rounded-full font-bold">
                            #{p.id_programare}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-400">
                        📅 Înmormântare:{" "}
                        <strong className="text-zinc-200">
                          {new Date(p.data_inmormantare).toLocaleDateString("ro-RO")}
                        </strong>
                      </p>
                      <p className="text-xs text-zinc-400">📍 {p.cimitir?.adresa}</p>
                      {p.programari_servicii?.length > 0 && (
                        <p className="text-xs text-[#d4af37] pt-1">
                          Servicii: {p.programari_servicii.map((ps: any) => ps.servicii?.nume_serviciu).join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* GRID 2 COLOANE STUDIO AI (TEXT / IMAGINE) */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 bg-[#121215] border border-zinc-800 p-7 rounded-2xl shadow-2xl">
              <h2 className="text-xl font-serif font-bold text-white mb-1">⚙️ Configurare Generator AI</h2>
              <p className="text-zinc-400 text-xs mb-6">
                Cost: <strong className="text-[#fef08a]">Text (1 credit)</strong> sau{" "}
                <strong className="text-[#fef08a]">Imagine (2 credite)</strong>.
              </p>

              <form onSubmit={handleGenerate} className="space-y-5">
                {mode === "text" ? (
                  <div>
                    <label className="block mb-2 text-zinc-200 font-semibold text-sm">Tip document:</label>
                    <select
                      value={tipText}
                      onChange={(e) => setTipText(e.target.value)}
                      className="w-full p-3.5 rounded-xl border border-zinc-700 bg-[#09090b] text-white focus:border-[#d4af37] focus:outline-none"
                    >
                      <option value="necrolog">Cuvânt de Rămas Bun / Necrolog</option>
                      <option value="predica">Predică Duminicală / Sărbătoare</option>
                      <option value="anunt">Anunț Parohial / Pomenire</option>
                    </select>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#09090b] border border-[#d4af37]/30 text-xs text-zinc-300">
                    🎨 Stil vizual: <strong className="text-[#fef08a]">Artă Sacră / Comemorativă</strong> — ideal pentru ilustrații de pomenire sau afișe parohiale.
                  </div>
                )}

                <div>
                  <label className="block mb-2 text-zinc-200 font-semibold text-sm">
                    {mode === "text" ? "Numele persoanei sau tema dorită:" : "Descrierea imaginii dorite:"}
                  </label>
                  <textarea
                    rows={4}
                    value={tema}
                    onChange={(e) => setTema(e.target.value)}
                    placeholder={
                      mode === "text"
                        ? 'ex: "Necrolog pentru Ion Popescu, 78 ani, om blând și credincios"'
                        : 'ex: "Lumânare aprinsă lângă o cruce aurie și flori albe la apus"'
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
                      download="ilustratie-eternis.png"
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
                    <img src={resultImage} alt={tema} className="w-full h-auto max-h-[460px] object-cover block" />
                  </div>
                ) : (
                  <div className="h-[310px] border-2 border-dashed border-zinc-800 rounded-xl flex flex-col items-center justify-center text-center p-8 text-zinc-500">
                    <div className="text-4xl mb-3">✨</div>
                    <p className="font-semibold text-zinc-400">Niciun conținut generat încă</p>
                    <p className="text-xs mt-1 max-w-sm">
                      Alege „Trimite Detalii Înmormântare” pentru a înregistra un caz sau folosește generatorul AI.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-zinc-800/80 flex justify-between items-center text-xs text-zinc-500">
                <span>Toate datele sunt salvate în baza de date Eternis.</span>
                <span className="text-[#d4af37] font-semibold">Eternis AI Engine</span>
              </div>
            </div>
          </div>
        )}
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
