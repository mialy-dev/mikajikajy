import { useEffect, useRef, useState } from "react";
import { buildPv, loadImage, slugify, STATUTS } from "./pvPdf";

const RED = "#E52327";

const DEFAULT_NOTES =
  "La MOE nommera un représentant pour assister aux essais\nLa SHLMR est représenté par le Chargé de travaux";
const DEFAULT_DESC =
  "Mise en eau de la toiture-terrasse pendant 48h avec de l'eau colorée avec au moins 5 cm de hauteur d'eau au-dessus du point le plus haut de l'évacuation.";

let counter = 0;
const uid = () => `id${++counter}`;

const newAnnotation = () => ({ id: uid(), lot: "", remarque: "", statut: "conforme", photo: null, x: null, y: null });
const newEssai = () => ({
  id: uid(),
  batiment: "",
  description: DEFAULT_DESC,
  debut: "",
  fin: "",
  pente: "",
  constat: "aucune",
  infiltrations: "",
  plan: null,
  annotations: [],
});
const newData = () => ({
  titre: "PV de mise en eau",
  lieu: "",
  organisme: "",
  date: new Date().toISOString().slice(0, 10),
  logo: null,
  operation: "",
  entreprise: "",
  debut: [{ nom: "" }],
  fin: [{ nom: "" }],
  notes: DEFAULT_NOTES,
  essais: [newEssai()],
});

/* ---------- Petits composants ---------- */

function Field({ label, id, wide, children }) {
  return (
    <div className={`pvc-field${wide ? " pvc-wide" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function PersonList({ label, rows, onChange }) {
  const set = (i, nom) => onChange(rows.map((r, k) => (k === i ? { nom } : r)));
  const remove = (i) => onChange(rows.length === 1 ? [{ nom: "" }] : rows.filter((_, k) => k !== i));
  return (
    <fieldset className="pvc-group pvc-wide">
      <legend>{label}</legend>
      {rows.map((r, i) => (
        <div className="pvc-person" key={i}>
          <input
            aria-label={`${label} ${i + 1}`}
            value={r.nom}
            onChange={(e) => set(i, e.target.value)}
            placeholder="Nom / Prénom / Organisme"
          />
          <button type="button" className="pvc-ghost" onClick={() => remove(i)}>
            Retirer
          </button>
        </div>
      ))}
      <button type="button" className="pvc-link" onClick={() => onChange([...rows, { nom: "" }])}>
        Ajouter une personne
      </button>
    </fieldset>
  );
}

function ImagePick({ label, image, onPick, onClear }) {
  const ref = useRef(null);
  const handle = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onPick(file);
  };
  return (
    <div className="pvc-imgpick">
      <input ref={ref} type="file" accept="image/*" hidden onChange={handle} />
      <button type="button" className="pvc-secondary" onClick={() => ref.current?.click()}>
        {image ? `Remplacer : ${label}` : label}
      </button>
      {image && (
        <>
          <img src={image.dataUrl} alt="" className="pvc-mini" />
          <button type="button" className="pvc-ghost" onClick={onClear}>
            Retirer
          </button>
        </>
      )}
    </div>
  );
}

/* ---------- Composant principal ---------- */

export default function PVCreateModal() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(newData);
  const [placing, setPlacing] = useState(null); // { essaiId, annId }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const set = (key) => (e) => setData((d) => ({ ...d, [key]: e.target.value }));

  const updateEssai = (id, patch) =>
    setData((d) => ({ ...d, essais: d.essais.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));

  const updateAnnot = (eid, aid, patch) =>
    setData((d) => ({
      ...d,
      essais: d.essais.map((s) =>
        s.id === eid ? { ...s, annotations: s.annotations.map((a) => (a.id === aid ? { ...a, ...patch } : a)) } : s
      ),
    }));

  const pickImage = async (file, apply) => {
    try {
      apply(await loadImage(file));
      setMessage("");
    } catch {
      setMessage("Image illisible. Choisissez un fichier JPG, PNG ou WebP.");
    }
  };

  const addEssai = () => setData((d) => ({ ...d, essais: [...d.essais, newEssai()] }));
  const removeEssai = (id) =>
    setData((d) => (d.essais.length === 1 ? d : { ...d, essais: d.essais.filter((s) => s.id !== id) }));

  const addAnnot = (eid) =>
    setData((d) => ({
      ...d,
      essais: d.essais.map((s) => (s.id === eid ? { ...s, annotations: [...s.annotations, newAnnotation()] } : s)),
    }));
  const removeAnnot = (eid, aid) =>
    setData((d) => ({
      ...d,
      essais: d.essais.map((s) => (s.id === eid ? { ...s, annotations: s.annotations.filter((a) => a.id !== aid) } : s)),
    }));

  const onPlanClick = (e, essai) => {
    if (!placing || placing.essaiId !== essai.id) return;
    const r = e.currentTarget.getBoundingClientRect();
    updateAnnot(essai.id, placing.annId, {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    });
    setPlacing(null);
  };

  const handleDownload = () => {
    const missing = [];
    if (!data.titre.trim()) missing.push("le titre");
    if (!data.operation.trim()) missing.push("le nom de l'opération");
    if (!data.entreprise.trim()) missing.push("l'entreprise titulaire du lot");
    if (missing.length) {
      setMessage(`Renseignez ${missing.join(", ")}.`);
      return;
    }
    setBusy(true);
    setMessage("");
    setTimeout(() => {
      try {
        const doc = buildPv(data);
        doc.save(`PV-${slugify(data.operation)}-${slugify(data.titre).slice(0, 40)}.pdf`);
        setMessage("PDF téléchargé.");
      } catch (err) {
        console.error(err);
        setMessage("La génération du PDF a échoué. Vérifiez les images puis réessayez.");
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  return (
    <>
      <style>{CSS}</style>
      <button type="button" className="pvc-open" onClick={() => setOpen(true)}>
        Créer un PV
      </button>

      {open && (
        <div className="pvc-overlay" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="pvc-dialog" role="dialog" aria-modal="true" aria-labelledby="pvc-title">
            <header className="pvc-head">
              <h2 id="pvc-title">Nouveau PV de mise en eau</h2>
              <button type="button" className="pvc-close" onClick={() => setOpen(false)} aria-label="Fermer">
                ×
              </button>
            </header>

            <div className="pvc-body">
              {/* En-tête du document */}
              <fieldset className="pvc-group pvc-wide pvc-grid">
                <legend>En-tête du document</legend>
                <Field label="Titre" id="pvc-titre" wide>
                  <input id="pvc-titre" value={data.titre} onChange={set("titre")} />
                </Field>
                <Field label="Sous-titre (opération, bâtiment)" id="pvc-lieu" wide>
                  <input id="pvc-lieu" value={data.lieu} onChange={set("lieu")} placeholder="LACOUTURE — Bâtiment E (Toiture)" />
                </Field>
                <Field label="Organisme" id="pvc-org">
                  <input id="pvc-org" value={data.organisme} onChange={set("organisme")} placeholder="SEMAC" />
                </Field>
                <Field label="Date du document" id="pvc-date">
                  <input id="pvc-date" type="date" value={data.date} onChange={set("date")} />
                </Field>
                <div className="pvc-wide">
                  <ImagePick
                    label="Ajouter le logo"
                    image={data.logo}
                    onPick={(f) => pickImage(f, (img) => setData((d) => ({ ...d, logo: img })))}
                    onClear={() => setData((d) => ({ ...d, logo: null }))}
                  />
                </div>
              </fieldset>

              <Field label="Nom de l'opération" id="pvc-op" wide>
                <input id="pvc-op" value={data.operation} onChange={set("operation")} placeholder="LACOUTURE" />
              </Field>
              <Field label="Entreprise titulaire du lot" id="pvc-ent" wide>
                <input id="pvc-ent" value={data.entreprise} onChange={set("entreprise")} placeholder="ÉTANCHÉITÉ" />
              </Field>

              <PersonList
                label="Personnes présentes lors de la mise en eau"
                rows={data.debut}
                onChange={(rows) => setData((d) => ({ ...d, debut: rows }))}
              />
              <PersonList
                label="Personnes présentes lors de la fin de la mise en eau"
                rows={data.fin}
                onChange={(rows) => setData((d) => ({ ...d, fin: rows }))}
              />
              <Field label="Notes sous les tableaux (une par ligne)" id="pvc-notes" wide>
                <textarea id="pvc-notes" rows={2} value={data.notes} onChange={set("notes")} />
              </Field>

              {/* Essais */}
              {data.essais.map((s, i) => (
                <fieldset className="pvc-group pvc-wide pvc-grid pvc-essai" key={s.id}>
                  <legend>Essai {i + 1}</legend>

                  <Field label="Bâtiment" id={`b-${s.id}`} wide>
                    <input id={`b-${s.id}`} value={s.batiment} onChange={(e) => updateEssai(s.id, { batiment: e.target.value })} placeholder="Bâtiment E - Toiture" />
                  </Field>
                  <Field label="Essai réalisé" id={`d-${s.id}`} wide>
                    <textarea id={`d-${s.id}`} rows={3} value={s.description} onChange={(e) => updateEssai(s.id, { description: e.target.value })} />
                  </Field>
                  <Field label="Mise en eau (date et heure)" id={`s-${s.id}`}>
                    <input id={`s-${s.id}`} type="datetime-local" value={s.debut} onChange={(e) => updateEssai(s.id, { debut: e.target.value })} />
                  </Field>
                  <Field label="Fin de l'essai (date et heure)" id={`f-${s.id}`}>
                    <input id={`f-${s.id}`} type="datetime-local" value={s.fin} onChange={(e) => updateEssai(s.id, { fin: e.target.value })} />
                  </Field>
                  <Field label="Pente mesurée vers les évacuations (%)" id={`p-${s.id}`}>
                    <input id={`p-${s.id}`} inputMode="decimal" value={s.pente} onChange={(e) => updateEssai(s.id, { pente: e.target.value })} placeholder="2" />
                  </Field>

                  <div className="pvc-field pvc-wide">
                    <span className="pvc-label">Constats</span>
                    <label className="pvc-radio">
                      <input type="radio" name={`c-${s.id}`} checked={s.constat === "aucune"} onChange={() => updateEssai(s.id, { constat: "aucune" })} />
                      Pas d'infiltrations
                    </label>
                    <label className="pvc-radio">
                      <input type="radio" name={`c-${s.id}`} checked={s.constat === "infiltrations"} onChange={() => updateEssai(s.id, { constat: "infiltrations" })} />
                      Infiltrations et/ou fuites
                    </label>
                    {s.constat === "infiltrations" && (
                      <input
                        aria-label="Infiltrations et/ou fuites par"
                        value={s.infiltrations}
                        onChange={(e) => updateEssai(s.id, { infiltrations: e.target.value })}
                        placeholder="Par : relevé nord, évacuation EP2…"
                      />
                    )}
                  </div>

                  {/* Plan */}
                  <div className="pvc-wide">
                    <ImagePick
                      label="Ajouter le plan de repérage"
                      image={null}
                      onPick={(f) => pickImage(f, (img) => updateEssai(s.id, { plan: img }))}
                    />
                    {s.plan && (
                      <>
                        <p className="pvc-hint">
                          {placing?.essaiId === s.id
                            ? "Cliquez sur le plan pour placer le repère."
                            : "Pour chaque annotation, utilisez « Placer sur le plan »."}
                        </p>
                        <div
                          className={`pvc-plan${placing?.essaiId === s.id ? " is-placing" : ""}`}
                          onClick={(e) => onPlanClick(e, s)}
                        >
                          <img src={s.plan.dataUrl} alt="Plan de repérage" />
                          {s.annotations.map(
                            (a, k) =>
                              a.x != null && (
                                <span key={a.id} className="pvc-pin" style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%` }}>
                                  {k + 1}
                                </span>
                              )
                          )}
                        </div>
                        <button type="button" className="pvc-ghost" onClick={() => updateEssai(s.id, { plan: null })}>
                          Retirer le plan
                        </button>
                      </>
                    )}
                  </div>

                  {/* Annotations */}
                  <div className="pvc-wide">
                    <span className="pvc-label">Annotations</span>
                    {s.annotations.map((a, k) => (
                      <div className="pvc-annot" key={a.id}>
                        <span className="pvc-badge">{k + 1}</span>
                        <div className="pvc-annot-fields">
                          <input aria-label={`Lot de l'annotation ${k + 1}`} value={a.lot} onChange={(e) => updateAnnot(s.id, a.id, { lot: e.target.value })} placeholder="Lot (ex. Toiture-terrasse inaccessible)" />
                          <textarea aria-label={`Remarque de l'annotation ${k + 1}`} rows={2} value={a.remarque} onChange={(e) => updateAnnot(s.id, a.id, { remarque: e.target.value })} placeholder="Remarque" />
                          <select aria-label={`Statut de l'annotation ${k + 1}`} value={a.statut} onChange={(e) => updateAnnot(s.id, a.id, { statut: e.target.value })}>
                            {Object.keys(STATUTS).map((st) => (
                              <option key={st}>{st}</option>
                            ))}
                          </select>
                          <ImagePick
                            label="Ajouter une photo"
                            image={a.photo}
                            onPick={(f) => pickImage(f, (img) => updateAnnot(s.id, a.id, { photo: img }))}
                            onClear={() => updateAnnot(s.id, a.id, { photo: null })}
                          />
                          <div className="pvc-row">
                            {s.plan && (
                              <button type="button" className="pvc-link" onClick={() => setPlacing({ essaiId: s.id, annId: a.id })}>
                                {a.x != null ? "Déplacer sur le plan" : "Placer sur le plan"}
                              </button>
                            )}
                            <button type="button" className="pvc-ghost" onClick={() => removeAnnot(s.id, a.id)}>
                              Retirer l'annotation
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                    <button type="button" className="pvc-link" onClick={() => addAnnot(s.id)}>
                      Ajouter une annotation
                    </button>
                  </div>

                  {data.essais.length > 1 && (
                    <div className="pvc-wide">
                      <button type="button" className="pvc-ghost" onClick={() => removeEssai(s.id)}>
                        Supprimer l'essai {i + 1}
                      </button>
                    </div>
                  )}
                </fieldset>
              ))}

              <div className="pvc-wide">
                <button type="button" className="pvc-secondary" onClick={addEssai}>
                  Ajouter un essai
                </button>
              </div>
            </div>

            <footer className="pvc-foot">
              <p className="pvc-status" role="status">{message}</p>
              <button type="button" className="pvc-ghost" onClick={() => setOpen(false)}>
                Annuler
              </button>
              <button type="button" className="pvc-primary" onClick={handleDownload} disabled={busy}>
                {busy ? "Génération…" : "Télécharger le PDF"}
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- Styles autonomes ---------- */

const CSS = `
.pvc-open{background:${RED};color:#fff;border:0;border-radius:8px;padding:12px 22px;font-weight:600;font-size:15px;font-family:inherit;cursor:pointer}
.pvc-open:hover,.pvc-primary:hover{filter:brightness(.92)}
.pvc-open:focus-visible,.pvc-primary:focus-visible,.pvc-secondary:focus-visible,.pvc-ghost:focus-visible,.pvc-link:focus-visible,.pvc-close:focus-visible{outline:3px solid #111;outline-offset:2px}
.pvc-overlay{position:fixed;inset:0;background:rgba(15,15,15,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:1000}
.pvc-dialog{background:#fff;color:#1a1a1a;width:100%;max-width:780px;max-height:calc(100vh - 32px);border-radius:12px;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.3);font-family:inherit}
.pvc-head{display:flex;align-items:center;justify-content:space-between;padding:18px 22px;border-bottom:1px solid #e6e6e6}
.pvc-head h2{margin:0;font-size:19px}
.pvc-close{background:none;border:0;font-size:28px;line-height:1;cursor:pointer;color:#555;padding:0 6px}
.pvc-body{padding:20px 22px;overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;gap:16px}
.pvc-wide{grid-column:1 / -1}
.pvc-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.pvc-field label,.pvc-label,.pvc-group legend{display:block;font-weight:600;font-size:14px;margin-bottom:6px}
.pvc-field input[type=text],.pvc-field input:not([type]),.pvc-field input[type=date],.pvc-field input[type=datetime-local],.pvc-field textarea,.pvc-person input,.pvc-annot input,.pvc-annot textarea,.pvc-annot select,.pvc-field>input{width:100%;box-sizing:border-box;border:1px solid #c9c9c9;border-radius:8px;padding:10px 12px;font:inherit;font-size:15px;background:#fff;color:inherit}
.pvc-field input:focus,.pvc-field textarea:focus,.pvc-person input:focus,.pvc-annot input:focus,.pvc-annot textarea:focus,.pvc-annot select:focus{outline:2px solid ${RED};border-color:${RED}}
.pvc-field textarea,.pvc-annot textarea{resize:vertical}
.pvc-group{border:1px solid #e1e1e1;border-radius:10px;padding:12px 14px 14px;margin:0;min-width:0}
.pvc-essai{border-color:#b8c8e0;background:#fafcff}
.pvc-group legend{padding:0 6px}
.pvc-person{display:grid;grid-template-columns:1fr auto;gap:8px;margin-bottom:8px}
.pvc-radio{display:flex;align-items:center;gap:8px;font-weight:400!important;margin:4px 0}
.pvc-radio input{width:auto!important}
.pvc-secondary{background:#fff;border:1px solid ${RED};color:${RED};border-radius:8px;padding:9px 16px;font-weight:600;font-size:14px;font-family:inherit;cursor:pointer}
.pvc-secondary:hover{background:#fdecec}
.pvc-link{background:none;border:0;color:${RED};font-weight:600;font-size:14px;font-family:inherit;cursor:pointer;padding:4px 0;text-decoration:underline}
.pvc-ghost{background:none;border:0;color:#444;font-weight:500;font-size:14px;font-family:inherit;cursor:pointer;padding:8px 10px;border-radius:8px}
.pvc-ghost:hover{background:#f1f1f1}
.pvc-imgpick{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pvc-mini{height:40px;border-radius:6px;border:1px solid #ddd}
.pvc-hint{font-size:13px;color:#555;margin:10px 0 6px}
.pvc-plan{position:relative;line-height:0;border:1px solid #ccc;border-radius:6px;overflow:hidden;margin-bottom:6px}
.pvc-plan img{width:100%;display:block}
.pvc-plan.is-placing{cursor:crosshair;outline:3px solid ${RED}}
.pvc-pin{position:absolute;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:${RED};color:#fff;font:700 12px/22px sans-serif;text-align:center;pointer-events:none}
.pvc-annot{display:grid;grid-template-columns:auto 1fr;gap:12px;padding:12px 0;border-top:1px solid #e6e6e6}
.pvc-annot-fields{display:grid;gap:8px}
.pvc-badge{width:26px;height:26px;border-radius:50%;background:${RED};color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center}
.pvc-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.pvc-foot{display:flex;align-items:center;gap:8px;padding:14px 22px;border-top:1px solid #e6e6e6}
.pvc-status{flex:1;margin:0;font-size:13px;color:#555}
.pvc-primary{background:${RED};color:#fff;border:0;border-radius:8px;padding:11px 20px;font-weight:600;font-size:15px;font-family:inherit;cursor:pointer}
.pvc-primary:disabled{opacity:.6;cursor:progress}
@media (max-width:620px){
  .pvc-body,.pvc-grid{grid-template-columns:1fr}
  .pvc-foot{flex-wrap:wrap}
  .pvc-status{flex-basis:100%}
}
`;
