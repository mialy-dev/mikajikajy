import { jsPDF } from "jspdf";

const NAVY = [30, 58, 95];
const LIGHT = [220, 228, 242];
const BORDER = [184, 200, 224];
const TEXT = [30, 41, 59];
const GREY = [100, 116, 139];
const RED = [220, 38, 38];

const PW = 210;
const PH = 297;
const M = 15;
const CW = PW - M * 2;
const TOP = 36; // début du contenu sous l'en-tête

export const STATUTS = {
  conforme: [22, 163, 74],
  "non conforme": [220, 38, 38],
  "à vérifier": [217, 119, 6],
};

/* ---------- Utilitaires ---------- */

export function formatDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function formatDateTime(value) {
  if (!value) return "";
  const [d, t] = value.split("T");
  return `${formatDate(d)}${t ? " " + t : ""}`;
}

export function slugify(text = "") {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

// Lit un fichier image, le réduit et le convertit en JPEG (PDF léger).
export function loadImage(file, max = 1600) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture impossible"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image invalide"));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ name: file.name, dataUrl: canvas.toDataURL("image/jpeg", 0.85), width: w, height: h });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function fit(img, maxW, maxH) {
  let w = maxW;
  let h = (img.height / img.width) * w;
  if (h > maxH) {
    h = maxH;
    w = (img.width / img.height) * h;
  }
  return { w, h };
}

/* ---------- Génération ---------- */

export function buildPv(data) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = TOP;

  const header = () => {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, PW, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text("PLAN DE CONTRÔLE", PW / 2, 4.8, { align: "center" });

    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.4);
    doc.rect(0.2, 7, PW - 0.4, 21);
    doc.line(46, 7, 46, 28);
    doc.line(PW - 48, 7, PW - 48, 28);

    if (data.logo) {
      const { w, h } = fit(data.logo, 38, 15);
      doc.addImage(data.logo.dataUrl, "JPEG", 4 + (38 - w) / 2, 10 + (15 - h) / 2, w, h);
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...TEXT);
    const titleLines = doc.splitTextToSize(data.titre || "", 108).slice(0, 2);
    const ty = titleLines.length === 1 ? 16 : 13.5;
    titleLines.forEach((l, i) => doc.text(l, 51, ty + i * 5.5));
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...GREY);
    doc.text(doc.splitTextToSize(data.lieu || "", 108).slice(0, 1), 51, ty + titleLines.length * 5.5 + 0.5);

    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text(data.organisme || "", PW - 5, 17, { align: "right" });
    doc.setFontSize(9);
    doc.setTextColor(...GREY);
    doc.text(formatDate(data.date), PW - 5, 23, { align: "right" });
  };

  const newPage = () => {
    doc.addPage();
    header();
    y = TOP;
  };

  const ensure = (h) => {
    if (y + h > PH - 16) newPage();
  };

  header();

  /* --- Page 1 : opération et personnes présentes --- */
  const labelValue = (label, value) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...TEXT);
    doc.text(label, M, y);
    const w = doc.getTextWidth(label + " ");
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(value || "", CW - w);
    doc.text(lines, M + w, y);
    y += lines.length * 5.5 + 2.5;
  };

  labelValue("Nom de l'opération :", data.operation);
  labelValue("Entreprise titulaire du lot :", data.entreprise);
  y += 4;

  const notes = (data.notes || "").split("\n").map((n) => n.trim()).filter(Boolean);

  const presentsTable = (title, rows) => {
    ensure(45);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...TEXT);
    doc.text(title, M, y);
    y += 5;

    const c1 = CW * 0.7;
    doc.setFillColor(...LIGHT);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.4);
    doc.rect(M, y, c1, 8, "FD");
    doc.rect(M + c1, y, CW - c1, 8, "FD");
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text("Nom / Prénom / Organisme", M + c1 / 2, y + 5.4, { align: "center" });
    doc.text("Visa", M + c1 + (CW - c1) / 2, y + 5.4, { align: "center" });
    y += 8;

    const list = rows.filter((r) => r.nom.trim());
    (list.length ? list : [{ nom: "" }]).forEach((r) => {
      ensure(11);
      doc.setDrawColor(...BORDER);
      doc.rect(M, y, c1, 11);
      doc.rect(M + c1, y, CW - c1, 11);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(...TEXT);
      doc.text(doc.splitTextToSize(r.nom, c1 - 8).slice(0, 1), M + 4, y + 6.8);
      y += 11;
    });

    y += 4;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(...GREY);
    notes.forEach((n) => {
      ensure(5);
      doc.text(n, M, y);
      y += 4.2;
    });
    y += 8;
  };

  presentsTable("Personnes présentes lors de la mise en eau :", data.debut);
  presentsTable("Personnes présentes lors de la fin de la mise en eau :", data.fin);

  /* --- Essais --- */
  data.essais.forEach((e, i) => {
    newPage();

    doc.setFillColor(230, 235, 243);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.4);
    doc.rect(M, y, CW, 10, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text(`ESSAI ${i + 1}`, PW / 2, y + 6.6, { align: "center" });
    y += 19;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(...TEXT);
    doc.text(e.batiment || "", M, y);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.text("Essai réalisé :", M, y);
    y += 7;
    doc.setFont("helvetica", "normal");
    const desc = doc.splitTextToSize(e.description || "", CW);
    doc.text(desc, M, y);
    y += desc.length * 5.6 + 5;

    const VX = 115;
    const dateRow = (label, value) => {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...TEXT);
      doc.text(label, M, y);
      doc.setFont("helvetica", "normal");
      doc.text(formatDateTime(value), VX + 1, y);
      doc.setDrawColor(...GREY);
      doc.setLineWidth(0.3);
      doc.line(VX, y + 1.8, PW - M, y + 1.8);
      y += 7.5;
    };
    dateRow("Date et heure de mise en eau :", e.debut);
    dateRow("Date et heure de fin de l'essai :", e.fin);
    y += 3;

    // Pente
    let x = M;
    doc.setFont("helvetica", "bold");
    doc.text("Pente mesurée", x, y);
    x += doc.getTextWidth("Pente mesurée ");
    doc.setFont("helvetica", "italic");
    doc.text("(vers les évacuations)", x, y);
    x += doc.getTextWidth("(vers les évacuations) ");
    doc.setFont("helvetica", "normal");
    doc.text(":", x, y);
    x += 3;
    doc.setDrawColor(...GREY);
    doc.line(x, y + 1.8, x + 26, y + 1.8);
    doc.text(String(e.pente || ""), x + 13, y, { align: "center" });
    doc.text("%", x + 29, y);
    y += 9;

    // Constats
    doc.setFont("helvetica", "bold");
    doc.text("Constats :", M, y);
    y += 7.5;

    const box = (checked) => {
      doc.setDrawColor(...TEXT);
      doc.setLineWidth(0.3);
      doc.rect(M, y - 3.4, 3.6, 3.6);
      if (checked) {
        doc.setLineWidth(0.5);
        doc.line(M + 0.4, y - 3, M + 3.2, y - 0.2);
        doc.line(M + 3.2, y - 3, M + 0.4, y - 0.2);
      }
    };

    box(e.constat === "aucune");
    doc.setFont("helvetica", "normal");
    doc.text("Pas d'infiltrations", M + 7, y);
    y += 8;

    box(e.constat === "infiltrations");
    doc.setFont("helvetica", "bold");
    doc.text("Infiltrations et/ou fuites par :", M + 9, y);
    y += 6;
    doc.setDrawColor(...GREY);
    doc.setLineWidth(0.3);
    doc.line(M + 9, y + 1.5, PW - M, y + 1.5);
    doc.line(M + 9, y + 7, PW - M, y + 7);
    if (e.constat === "infiltrations" && e.infiltrations) {
      doc.setFont("helvetica", "normal");
      const inf = doc.splitTextToSize(e.infiltrations, CW - 11).slice(0, 2);
      inf.forEach((l, k) => doc.text(l, M + 10, y + 0.5 + k * 5.5));
    }
    y += 12;

    if (e.plan || e.annotations.length) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...RED);
      doc.text("Photos et constats ci-dessous", PW - M, y, { align: "right" });
    }
    y += 8;

    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.5);
    doc.line(M, y, PW - M, y);
    y += 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text("SIGNATURES", M, y);
    y += 4;

    const bw = (CW - 6) / 2;
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.4);
    ["Entreprise", "Maître d'œuvre"].forEach((label, k) => {
      const bx = M + k * (bw + 6);
      doc.roundedRect(bx, y, bw, 30, 2, 2);
      doc.setFontSize(8.5);
      doc.text(label, bx + 4, y + 6);
    });
    y += 34;

    /* --- Plan et annotations --- */
    if (!e.plan && !e.annotations.length) return;
    newPage();

    doc.setFillColor(...LIGHT);
    doc.setDrawColor(...BORDER);
    doc.rect(M, y, CW, 11, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...NAVY);
    doc.text(e.batiment || `Essai ${i + 1}`, M + 5, y + 7);
    const n = e.annotations.length;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(PW - M - 32, y + 2, 28, 7, 3.5, 3.5, "FD");
    doc.setFontSize(8.5);
    doc.text(`${n} annotation${n > 1 ? "s" : ""}`, PW - M - 18, y + 6.6, { align: "center" });
    y += 19;

    if (e.plan) {
      const { w, h } = fit(e.plan, CW - 30, 105);
      const x0 = (PW - w) / 2;
      doc.setDrawColor(190, 190, 190);
      doc.setLineWidth(0.3);
      doc.rect(x0 - 1, y - 1, w + 2, h + 2);
      doc.addImage(e.plan.dataUrl, "JPEG", x0, y, w, h);
      e.annotations.forEach((a, k) => {
        if (a.x == null) return;
        const cx = x0 + a.x * w;
        const cy = y + a.y * h;
        doc.setFillColor(...RED);
        doc.circle(cx, cy, 2.7, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(255, 255, 255);
        doc.text(String(k + 1), cx, cy + 1.1, { align: "center" });
      });
      y += h + 10;
    }

    if (!n) return;
    ensure(45);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...NAVY);
    doc.text("DÉTAIL DES ANNOTATIONS", M, y);
    y += 2.5;
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.6);
    doc.line(M, y, PW - M, y);
    y += 5;

    const cols = [16, 38, 52, 28, 46];
    const xs = cols.reduce((acc, c, k) => [...acc, acc[k] + c], [M]);

    const tableHead = () => {
      doc.setFillColor(...LIGHT);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.4);
      cols.forEach((c, k) => doc.rect(xs[k], y, c, 9, "FD"));
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...NAVY);
      doc.text("N°", xs[0] + cols[0] / 2, y + 6, { align: "center" });
      doc.text("LOT", xs[1] + 3, y + 6);
      doc.text("REMARQUE", xs[2] + 3, y + 6);
      doc.text("STATUT", xs[3] + cols[3] / 2, y + 6, { align: "center" });
      doc.text("PHOTO", xs[4] + 3, y + 6);
      y += 9;
    };
    tableHead();

    e.annotations.forEach((a, k) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      const lot = doc.splitTextToSize(a.lot || "", cols[1] - 6);
      const rem = doc.splitTextToSize(a.remarque || "", cols[2] - 6);
      const ph = a.photo ? fit(a.photo, cols[4] - 6, 45) : null;
      const rowH = Math.max(22, lot.length * 5 + 9, rem.length * 5 + 9, ph ? ph.h + 6 : 0);
      if (y + rowH > PH - 16) {
        newPage();
        tableHead();
      }
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.4);
      cols.forEach((c, j) => doc.rect(xs[j], y, c, rowH));

      doc.setFillColor(...RED);
      doc.circle(xs[0] + cols[0] / 2, y + 8, 3.4, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(String(k + 1), xs[0] + cols[0] / 2, y + 9.2, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...TEXT);
      doc.text(lot, xs[1] + 3, y + 8);
      doc.text(rem, xs[2] + 3, y + 8);

      doc.setFont("helvetica", "bold");
      doc.setTextColor(...(STATUTS[a.statut] || TEXT));
      doc.text(a.statut || "", xs[3] + cols[3] / 2, y + 8.5, { align: "center" });

      if (ph) doc.addImage(a.photo.dataUrl, "JPEG", xs[4] + 3, y + 3, ph.w, ph.h);
      y += rowH;
    });
  });

  // Numérotation
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`Page ${p} / ${total}`, PW - M, PH - 8, { align: "right" });
  }

  return doc;
}
