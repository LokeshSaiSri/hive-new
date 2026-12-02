"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLenis } from "lenis/react";
import { hiveLogo } from "@/data/partners";
import {
  BACKGROUND,
  DETAILS,
  FILE_EXT,
  MAX_FILE_MB,
  PROFILE,
  SCHOLARSHIPS,
  SCHOLARSHIP_IDS,
  type Field,
  type ScholarshipId,
} from "@/components/scholarship/fields";

/* ─── state ─────────────────────────────────────────────────────────── */

type Upload = { id: string; name: string; size: number; path?: string; status: "uploading" | "done" | "error"; error?: string };
type Draft = {
  draftId: string;
  step: number;
  selected: ScholarshipId[];
  data: Record<string, string>;
  chips: Record<string, string[]>;
  files: Record<string, Upload[]>;
  declaration: boolean;
};

const STORE = "hs-scholarship-draft-v1";

function newDraft(): Draft {
  return { draftId: crypto.randomUUID(), step: 0, selected: [], data: {}, chips: {}, files: {}, declaration: false };
}

function loadDraft(): Draft | null {
  try {
    const raw = window.localStorage.getItem(STORE);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    if (!d?.draftId) return null;
    // Uploads that were still running when the page closed are gone
    for (const k of Object.keys(d.files ?? {})) d.files[k] = (d.files[k] ?? []).filter((f) => f.status === "done");
    return { ...newDraft(), ...d };
  } catch {
    return null;
  }
}

type StepKey = "choose" | "profile" | ScholarshipId | "sop" | "review";
function stepsFor(selected: ScholarshipId[]): { k: StepKey; t: string }[] {
  return [
    { k: "choose", t: "Choose scholarships" },
    { k: "profile", t: "Student details" },
    ...selected.map((id) => ({ k: id as StepKey, t: `${SCHOLARSHIPS[id].short} details` })),
    { k: "sop", t: "Statement of Purpose" },
    { k: "review", t: "Review and submit" },
  ];
}

const words = (t?: string) => (t?.trim() ? t.trim().split(/\s+/).length : 0);
const doneFiles = (d: Draft, k: string) => (d.files[k] ?? []).filter((f) => f.status === "done");

/** Missing items for one step (empty = complete) */
function missingFor(d: Draft, k: StepKey): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  const need = (f: Field) => {
    if (f.kind === "chips" || !f.required) return;
    if (f.kind === "file") {
      if (!doneFiles(d, f.key).length) out.push({ key: f.key, label: f.label });
    } else if (!d.data[f.key]?.trim()) out.push({ key: f.key, label: f.label });
  };
  if (k === "choose" && !d.selected.length) out.push({ key: "choose", label: "Choose at least one scholarship" });
  if (k === "profile") {
    PROFILE.forEach(need);
    const email = d.data.email?.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) out.push({ key: "email", label: "A valid email" });
    const phone = (d.data.phone ?? "").replace(/\D/g, "");
    if (d.data.phone?.trim() && phone.length < 10) out.push({ key: "phone", label: "A valid phone number" });
  }
  if (k === "need" || k === "builder" || k === "beyond") {
    const s = DETAILS[k];
    s.fields.forEach(need);
    s.files.forEach(need);
    if (s.anyFile && !s.files.some((f) => doneFiles(d, f.key).length)) out.push({ key: s.files[0].key, label: "At least one proof of venture" });
  }
  if (k === "sop") {
    for (const id of d.selected) {
      if (words(d.data[`sop_${id}`]) < 50 && !doneFiles(d, `sopf_${id}`).length) {
        out.push({ key: `sop_${id}`, label: `Statement of Purpose for the ${SCHOLARSHIPS[id].short} scholarship (50+ words, or upload it)` });
      }
    }
  }
  if (k === "review" && !d.declaration) out.push({ key: "declaration", label: "Confirm the declaration" });
  return out;
}

/* ─── icons ─────────────────────────────────────────────────────────── */

const svg = (d: ReactNode, size = 22, w = 1.8) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const ICON: Record<ScholarshipId, (s?: number) => ReactNode> = {
  need: (s) =>
    svg(
      <>
        <path d="M3 10.5 12 4l9 6.5" />
        <path d="M5 9.5V20h14V9.5" />
        <path d="M12 12.2c-1-1.3-3.2-.8-3.2.9 0 1.6 3.2 3.4 3.2 3.4s3.2-1.8 3.2-3.4c0-1.7-2.2-2.2-3.2-.9Z" />
      </>,
      s,
    ),
  builder: (s) =>
    svg(
      <>
        <path d="M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2" />
        <path d="M14.5 4.5c2.5-1 5-1 5-1s0 2.5-1 5L12 15l-3-3 5.5-7.5Z" />
        <path d="M9 12 6 11l2.5-3H12M12 15l1 3 3-2.5V12" />
      </>,
      s,
    ),
  beyond: (s) => svg(<path d="m12 3 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z" />, s),
};
const Tick = ({ size = 12 }: { size?: number }) => svg(<path d="m5 12.5 4.5 4.5L19 7.5" />, size, 3);
const UpIcon = () => svg(<path d="M12 16V4M7 9l5-5 5 5M5 20h14" />, 18, 2);
const FileIcon = () =>
  svg(
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5" />
    </>,
    16,
    1.8,
  );

/* ─── building blocks ───────────────────────────────────────────────── */

const inputCls = (bad: boolean) =>
  `w-full rounded-xl border-[1.5px] bg-white px-3.5 py-3 text-[15px] font-normal text-ink outline-none transition placeholder:text-[#9aa3b8] focus:border-electric-blue focus:shadow-[0_0_0_3px_rgba(30,68,226,0.14)] ${
    bad ? "border-[#d0453a] bg-[#fff8f7]" : "border-border-soft"
  }`;

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card-metallic-blue rounded-[22px] p-6 sm:p-9 ${className}`}>{children}</div>;
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-electric-blue">{children}</span>;
}

/* ─── component ─────────────────────────────────────────────────────── */

export function ScholarshipPortal() {
  const [d, setD] = useState<Draft | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [warn, setWarn] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState<{ reference: string; name: string; selected: ScholarshipId[] } | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const lenis = useLenis();

  useEffect(() => {
    setD(loadDraft() ?? newDraft());
  }, []);

  useEffect(() => {
    if (!d) return;
    try {
      window.localStorage.setItem(STORE, JSON.stringify(d));
    } catch {
      /* private mode: the draft just isn't kept */
    }
  }, [d]);

  const update = useCallback((fn: (x: Draft) => Draft) => setD((x) => (x ? fn(x) : x)), []);
  const steps = useMemo(() => stepsFor(d?.selected ?? []), [d?.selected]);
  const step = d ? Math.min(d.step, steps.length - 1) : 0;
  const current = steps[step]?.k ?? "choose";
  const missing = d ? missingFor(d, current) : [];
  const bad = (key: string) => showErrors && missing.some((m) => m.key === key);
  const uploading = d ? Object.values(d.files).some((l) => l.some((f) => f.status === "uploading")) : false;

  const stepsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const strip = stepsRef.current;
    const el = strip?.querySelector<HTMLElement>("[data-active='true']");
    if (strip && el && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: el.offsetLeft - 12, behavior: "smooth" });
  }, [step]);

  const scrollTop = () => {
    const top = (shellRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 24;
    if (lenis) lenis.scrollTo(top, { duration: 0.6 });
    else window.scrollTo({ top, behavior: "smooth" });
  };

  const go = (i: number) => {
    if (!d || (i > 0 && !d.selected.length)) return;
    setShowErrors(false);
    setSubmitError("");
    update((x) => ({ ...x, step: i }));
    scrollTop();
  };

  const next = () => {
    if (missing.length) {
      setShowErrors(true);
      return;
    }
    go(step + 1);
  };

  const setVal = (k: string, v: string) => update((x) => ({ ...x, data: { ...x.data, [k]: v } }));

  const toggleChip = (k: string, o: string) =>
    update((x) => {
      const cur = x.chips[k] ?? [];
      return { ...x, chips: { ...x.chips, [k]: cur.includes(o) ? cur.filter((c) => c !== o) : [...cur, o] } };
    });

  const pick = (id: ScholarshipId) => {
    if (!d) return;
    setWarn("");
    if (d.selected.includes(id)) update((x) => ({ ...x, selected: x.selected.filter((s) => s !== id) }));
    else if (d.selected.length >= 2) setWarn("You can apply for a maximum of two scholarships. Deselect one to choose another.");
    else update((x) => ({ ...x, selected: [...x.selected, id] }));
  };

  const setUpload = (field: string, id: string, patch: Partial<Upload> | null) =>
    update((x) => {
      const list = x.files[field] ?? [];
      return {
        ...x,
        files: { ...x.files, [field]: patch === null ? list.filter((f) => f.id !== id) : list.map((f) => (f.id === id ? { ...f, ...patch } : f)) },
      };
    });

  const addFiles = async (field: string, picked: File[]) => {
    if (!d || !picked.length) return;
    const items = picked.map((file) => {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      const error = !FILE_EXT.includes(ext)
        ? "Use a PDF, image, Word or PowerPoint file"
        : file.size > MAX_FILE_MB * 1024 * 1024
          ? `Larger than ${MAX_FILE_MB} MB`
          : file.size === 0
            ? "This file is empty"
            : undefined;
      return { file, up: { id: crypto.randomUUID(), name: file.name, size: file.size, status: error ? "error" : "uploading", error } as Upload };
    });
    update((x) => ({ ...x, files: { ...x.files, [field]: [...(x.files[field] ?? []), ...items.map((i) => i.up)] } }));

    const ok = items.filter((i) => i.up.status === "uploading");
    if (!ok.length) return;
    let links: { path: string; signed_url: string }[] = [];
    try {
      const res = await fetch("/api/scholarship/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft_id: d.draftId, files: ok.map((i) => ({ field, name: i.file.name, size: i.file.size })) }),
      });
      const json = (await res.json()) as { uploads?: { path: string; signed_url: string }[]; error?: string };
      if (!res.ok || !json.uploads) throw new Error(json.error ?? "Upload failed");
      links = json.uploads;
    } catch (e) {
      ok.forEach((i) => setUpload(field, i.up.id, { status: "error", error: e instanceof Error ? e.message : "Upload failed" }));
      return;
    }
    await Promise.all(
      ok.map(async (i, n) => {
        try {
          const form = new FormData();
          form.append("cacheControl", "3600");
          form.append("", i.file);
          const res = await fetch(links[n].signed_url, { method: "PUT", body: form, headers: { "x-upsert": "false" } });
          if (!res.ok) throw new Error();
          setUpload(field, i.up.id, { status: "done", path: links[n].path });
        } catch {
          setUpload(field, i.up.id, { status: "error", error: "Upload failed. Check your connection and try again." });
        }
      }),
    );
  };

  const submit = async () => {
    if (!d) return;
    const allMissing = steps.flatMap((s, i) => missingFor(d, s.k).map((m) => ({ ...m, step: i })));
    if (allMissing.length) {
      setShowErrors(true);
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    const answers: Record<string, string | string[] | boolean> = { declaration: true };
    for (const [k, v] of Object.entries(d.data)) {
      // Only the scholarships chosen (a student may have filled one in, then switched)
      const sec = k.match(/^(n|b|a)_/)?.[1];
      const id = sec === "n" ? "need" : sec === "b" ? "builder" : sec === "a" ? "beyond" : k.startsWith("sop_") ? k.slice(4) : null;
      if (id && !d.selected.includes(id as ScholarshipId)) continue;
      if (v.trim()) answers[k] = v.trim();
    }
    for (const [k, v] of Object.entries(d.chips)) if (v.length) answers[k] = v;
    const keepFile = (k: string) => {
      const id = k.startsWith("sopf_") ? k.slice(5) : k[0] === "n" ? "need" : k[0] === "b" ? "builder" : "beyond";
      return d.selected.includes(id as ScholarshipId);
    };
    const files = Object.entries(d.files)
      .filter(([k]) => keepFile(k))
      .flatMap(([field, list]) => list.filter((f) => f.status === "done" && f.path).map((f) => ({ field, name: f.name, path: f.path, size: f.size })));
    try {
      const res = await fetch("/api/scholarship/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft_id: d.draftId, scholarships: d.selected, answers, files, page_url: window.location.href }),
      });
      const json = (await res.json()) as { reference?: string; error?: string };
      if (!res.ok || !json.reference) throw new Error(json.error ?? "Couldn't submit");
      setDone({ reference: json.reference, name: d.data.name?.trim().split(/\s+/)[0] ?? "", selected: d.selected });
      try {
        window.localStorage.removeItem(STORE);
      } catch {
        /* ignore */
      }
      scrollTop();
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Couldn't submit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ─── field renderers ─── */

  const renderField = (f: Field) => {
    if (!d) return null;
    const req = "required" in f && f.required ? <span className="text-electric-blue"> *</span> : null;
    if (f.kind === "chips") {
      const cur = d.chips[f.key] ?? [];
      return (
        <div key={f.key} className="flex flex-col gap-2.5 sm:col-span-2">
          <span className="text-sm font-semibold text-ink">{f.label}</span>
          <div className="flex flex-wrap gap-2">
            {f.options.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => toggleChip(f.key, o)}
                className={`rounded-full border-[1.5px] px-3.5 py-2 text-sm font-medium transition ${
                  cur.includes(o) ? "border-ink bg-ink text-white" : "border-border-soft bg-white text-ink hover:border-blue-glow"
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      );
    }
    if (f.kind === "file") {
      const list = d.files[f.key] ?? [];
      const has = list.some((x) => x.status === "done");
      return (
        <div key={f.key} className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-ink">
            {f.label}
            {req}
          </span>
          <label
            className={`flex cursor-pointer items-center gap-3.5 rounded-2xl border-[1.5px] px-4 py-3.5 transition ${
              bad(f.key)
                ? "border-dashed border-[#d0453a] bg-[#fff8f7]"
                : has
                  ? "border-solid border-[#0e7c4a]/50 bg-[#f0faf4]"
                  : "border-dashed border-[#aeb9d6] bg-cream hover:border-electric-blue hover:bg-[#f1f4ff]"
            }`}
          >
            <input
              type="file"
              multiple
              className="hidden"
              accept={FILE_EXT.map((e) => `.${e}`).join(",")}
              onChange={(e) => {
                void addFiles(f.key, Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border-soft bg-white ${has ? "text-[#0e7c4a]" : "text-electric-blue"}`}>
              {has ? <Tick size={18} /> : <UpIcon />}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-ink">{has ? "Add another file" : "Upload file"}</span>
              <span className="block text-[12.5px] text-[#5a6580]">{f.sub}</span>
            </span>
          </label>
          {list.length ? (
            <ul className="flex flex-col gap-1.5">
              {list.map((u) => (
                <li key={u.id} className="flex items-center gap-2 rounded-lg bg-white/70 px-2.5 py-1.5 text-[13px] ring-1 ring-border-soft">
                  <span className={u.status === "error" ? "text-[#d0453a]" : u.status === "done" ? "text-[#0e7c4a]" : "text-electric-blue"}>
                    <FileIcon />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{u.name}</span>
                    {u.status === "error" ? <span className="block text-[12px] text-[#d0453a]">{u.error}</span> : null}
                  </span>
                  {u.status === "uploading" ? (
                    <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-electric-blue/25 border-t-electric-blue" aria-label="Uploading" />
                  ) : (
                    <button type="button" onClick={() => setUpload(f.key, u.id, null)} className="shrink-0 rounded px-1.5 text-[12px] font-semibold text-[#5a6580] hover:text-ink">
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      );
    }
    const full = f.kind === "area" || ("full" in f && f.full);
    const hint = "hint" in f && f.hint ? <small className="text-[12.5px] font-normal text-[#5a6580]">{f.hint}</small> : null;
    return (
      <label key={f.key} className={`flex flex-col gap-2 text-sm font-semibold text-ink ${full ? "sm:col-span-2" : ""}`}>
        <span>
          {f.label}
          {req}
        </span>
        {hint}
        {f.kind === "select" ? (
          <select className={inputCls(bad(f.key))} value={d.data[f.key] ?? ""} onChange={(e) => setVal(f.key, e.target.value)}>
            <option value="">Select</option>
            {f.options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : f.kind === "area" ? (
          <textarea className={`${inputCls(bad(f.key))} min-h-[124px] resize-y`} placeholder={f.ph} value={d.data[f.key] ?? ""} onChange={(e) => setVal(f.key, e.target.value)} />
        ) : (
          <input type={f.kind} className={inputCls(bad(f.key))} placeholder={f.ph} value={d.data[f.key] ?? ""} onChange={(e) => setVal(f.key, e.target.value)} />
        )}
      </label>
    );
  };

  const grid = (fields: Field[]) => <div className="mt-6 grid gap-x-5 gap-y-5 sm:grid-cols-2">{fields.map(renderField)}</div>;

  const errorBox =
    showErrors && missing.length ? (
      <div className="mt-6 rounded-2xl border border-[#d0453a]/25 bg-[#fff8f7] px-4 py-3 text-sm text-[#a3271d]" role="alert">
        <b className="font-semibold">Before you continue:</b> {missing.map((m) => m.label).join(" · ")}
      </div>
    ) : null;

  const actions = (last = false) => (
    <div className="mt-8 flex items-center justify-between gap-3">
      {step > 0 ? (
        <button type="button" onClick={() => go(step - 1)} className="rounded-full border-[1.5px] border-border-soft bg-white px-6 py-3 text-[15px] font-semibold text-ink transition hover:border-ink">
          Back
        </button>
      ) : (
        <span />
      )}
      {last ? (
        <button
          type="button"
          onClick={submit}
          disabled={submitting || uploading}
          className="rounded-full bg-accent px-7 py-3 text-[15px] font-bold text-ink shadow-[0_10px_30px_rgba(255,207,0,0.35)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Submitting…" : uploading ? "Waiting for uploads…" : "Submit application"}
        </button>
      ) : (
        <button
          type="button"
          onClick={next}
          disabled={!d?.selected.length || uploading}
          className="rounded-full bg-accent px-7 py-3 text-[15px] font-bold text-ink shadow-[0_10px_30px_rgba(255,207,0,0.35)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {uploading ? "Uploading…" : "Continue →"}
        </button>
      )}
    </div>
  );

  /* ─── views ─── */

  const view = () => {
    if (!d) return <Card className="h-[420px] animate-pulse">{null}</Card>;
    const n = d.selected.length;

    if (current === "choose")
      return (
        <Card>
          <Eyebrow>Step 1</Eyebrow>
          <h2 className="mt-2 text-[28px] font-bold leading-tight tracking-[-0.03em] text-ink sm:text-[34px]">Which scholarships are you applying for?</h2>
          <p className="mt-2 max-w-[640px] text-base text-[#5a6580]">
            You can apply for one scholarship or two, but not all three. Every scholarship needs its own supporting documents and a Statement of Purpose, so choose the ones that describe you best.
          </p>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {SCHOLARSHIP_IDS.map((id) => {
              const s = SCHOLARSHIPS[id];
              const on = d.selected.includes(id);
              const lock = !on && n >= 2;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => pick(id)}
                  aria-pressed={on}
                  className={`group relative flex min-h-[300px] flex-col gap-3 rounded-[20px] border-[1.5px] p-6 text-left transition duration-200 ${
                    on
                      ? "border-electric-blue bg-[linear-gradient(180deg,#eef2ff,#fff)] shadow-[0_0_0_4px_rgba(30,68,226,0.12)]"
                      : "border-border-soft bg-white hover:-translate-y-0.5 hover:border-blue-glow hover:shadow-[0_18px_40px_rgba(6,15,50,0.08)]"
                  } ${lock ? "opacity-50" : ""}`}
                >
                  <span
                    className={`absolute right-5 top-5 grid h-6 w-6 place-items-center rounded-full border-[1.5px] text-white transition ${on ? "border-electric-blue bg-electric-blue" : "border-border-soft"}`}
                  >
                    {on ? <Tick /> : null}
                  </span>
                  <span className="card-metallic-dark grid h-12 w-12 place-items-center rounded-[14px] text-accent">{ICON[id]()}</span>
                  <h3 className="text-[19px] font-bold tracking-[-0.02em] text-ink">{s.name}</h3>
                  <p className="text-sm text-[#5a6580]">{s.blurb}</p>
                  <ul className="mt-auto grid gap-1.5 border-t border-dashed border-border-soft pt-3 text-[13px] text-ink">
                    {s.needs.map((x) => (
                      <li key={x} className="flex gap-2">
                        <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-electric-blue" />
                        {x}
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl bg-surface-lavender px-5 py-3.5 text-sm text-ink">
            <span>
              {n === 0 ? (
                <>
                  Choose <b>one or two</b> scholarships to continue.
                </>
              ) : n === 1 ? (
                <>
                  <b>{SCHOLARSHIPS[d.selected[0]].short}</b> selected. You can continue, or add one more.
                </>
              ) : (
                <>
                  <b>{d.selected.map((i) => SCHOLARSHIPS[i].short).join(" and ")}</b> selected. This is the maximum.
                </>
              )}
            </span>
            <span className="flex shrink-0 gap-1.5">
              {[0, 1].map((i) => (
                <i key={i} className={`block h-1.5 w-7 rounded-full transition ${n > i ? "bg-electric-blue" : "bg-border-soft"}`} />
              ))}
            </span>
          </div>
          <p className="mt-2 min-h-5 text-[13px] font-medium text-[#b4231b]">{warn}</p>
          {actions()}
        </Card>
      );

    if (current === "profile")
      return (
        <>
          <Card>
            <Eyebrow>Step 2</Eyebrow>
            <h2 className="mt-2 text-[28px] font-bold tracking-[-0.03em] text-ink sm:text-[34px]">Student details</h2>
            <p className="mt-2 text-base text-[#5a6580]">These details are used for all the scholarships you apply for. Use the phone and email you gave admissions.</p>
            {grid(PROFILE)}
          </Card>
          <Card className="mt-5">
            <h3 className="text-xl font-bold tracking-[-0.02em] text-ink">Background</h3>
            <p className="mt-1 text-[13px] text-[#5a6580]">A short summary helps the committee read your application in context.</p>
            {grid(BACKGROUND)}
            {errorBox}
            {actions()}
          </Card>
        </>
      );

    if (current === "need" || current === "builder" || current === "beyond") {
      const s = SCHOLARSHIPS[current];
      const det = DETAILS[current];
      return (
        <>
          <Card>
            <div className="flex flex-col items-start gap-4 border-b border-border-soft pb-5 sm:flex-row">
              <span className="card-metallic-dark grid h-12 w-12 shrink-0 place-items-center rounded-[14px] text-accent">{ICON[current](24)}</span>
              <div>
                <Eyebrow>Scholarship details</Eyebrow>
                <h2 className="mt-1 text-[26px] font-bold tracking-[-0.03em] text-ink sm:text-[30px]">{s.name}</h2>
                <p className="mt-1 text-[15px] text-[#5a6580]">{s.blurb}</p>
              </div>
            </div>
            {grid(det.fields)}
          </Card>
          <Card className="mt-5">
            <h3 className="text-xl font-bold tracking-[-0.02em] text-ink">{det.proofTitle}</h3>
            <p className="mt-1 text-[13px] text-[#5a6580]">
              {det.proofNote} PDF, JPG, PNG, Word or PowerPoint, up to {MAX_FILE_MB} MB each.
            </p>
            {grid(det.files)}
            {errorBox}
            {actions()}
          </Card>
        </>
      );
    }

    if (current === "sop")
      return (
        <>
          <Card>
            <Eyebrow>Statement of Purpose</Eyebrow>
            <h2 className="mt-2 text-[28px] font-bold tracking-[-0.03em] text-ink sm:text-[34px]">One statement for each scholarship</h2>
            <p className="mt-2 max-w-[640px] text-base text-[#5a6580]">Write a separate statement for each scholarship you selected. You can type it below, upload a document, or both.</p>
            <div className="hive-dark-band mt-6 overflow-hidden rounded-2xl px-5 py-5 text-sm">
              <b className="text-accent">What the committee looks for</b>
              <ol className="mt-2 grid list-decimal gap-1 pl-5 text-white/80">
                <li>Why this scholarship, and why you</li>
                <li>What you have done so far that proves it</li>
                <li>What you will do with the programme</li>
                <li>How you plan to contribute to the HiveSchool community</li>
              </ol>
              <p className="mt-2 text-white/55">Recommended length: 500 to 800 words.</p>
            </div>
          </Card>
          {d.selected.map((id) => {
            const w = words(d.data[`sop_${id}`]);
            return (
              <Card key={id} className="mt-5">
                <div className="flex items-center gap-3.5">
                  <span className="card-metallic-dark grid h-10 w-10 place-items-center rounded-xl text-accent">{ICON[id](20)}</span>
                  <h3 className="text-xl font-bold tracking-[-0.02em] text-ink">SOP: {SCHOLARSHIPS[id].name}</h3>
                </div>
                <label className="mt-5 flex flex-col gap-2 text-sm font-semibold text-ink">
                  Your statement
                  <textarea
                    className={`${inputCls(bad(`sop_${id}`))} min-h-[260px] resize-y leading-relaxed`}
                    placeholder="Start writing here…"
                    value={d.data[`sop_${id}`] ?? ""}
                    onChange={(e) => setVal(`sop_${id}`, e.target.value)}
                  />
                </label>
                <div className="mt-1.5 flex justify-end text-xs">
                  <span className={w >= 500 && w <= 800 ? "font-semibold text-[#0e7c4a]" : w > 800 ? "font-semibold text-[#b4231b]" : "text-[#5a6580]"}>
                    {w} words{w > 0 && w < 500 ? " · aim for 500–800" : w > 800 ? " · over 800" : ""}
                  </span>
                </div>
                <div className="mt-3 grid">{renderField({ kind: "file", key: `sopf_${id}`, label: "Or upload your SOP", sub: "PDF or DOCX" })}</div>
              </Card>
            );
          })}
          <Card className="mt-5 !py-6">
            {errorBox}
            {actions()}
          </Card>
        </>
      );

    // review
    const val = (k: string) => d.data[k]?.trim() || (d.chips[k] ?? []).join(", ") || doneFiles(d, k).map((f) => f.name).join(", ");
    const row = (k: string, label: string) => {
      const v = val(k);
      return (
        <div key={k} className="grid border-t border-border-soft text-sm sm:grid-cols-[200px_1fr]">
          <dt className="px-5 pb-0 pt-2.5 text-[#5a6580] sm:py-2.5">{label}</dt>
          <dd className={`break-words px-5 pb-2.5 pt-0.5 sm:py-2.5 ${v ? "text-ink" : "italic text-[#9aa3b8]"}`}>{v || "Not provided"}</dd>
        </div>
      );
    };
    const block = (title: string, k: StepKey, rows: ReactNode) => {
      const i = steps.findIndex((s) => s.k === k);
      const miss = missingFor(d, k);
      return (
        <div key={title} className="mt-4 overflow-hidden rounded-2xl border border-border-soft bg-white">
          <div className="flex items-center justify-between gap-3 bg-surface-lavender px-5 py-3.5 font-semibold text-ink">
            <span className="flex items-center gap-2">
              {title}
              {miss.length ? <span className="rounded-full bg-[#fde8e6] px-2 py-0.5 text-[11px] font-bold text-[#b4231b]">{miss.length} missing</span> : null}
            </span>
            <button type="button" onClick={() => go(i)} className="text-sm font-semibold text-electric-blue hover:underline">
              {miss.length ? "Complete" : "Edit"}
            </button>
          </div>
          <dl>{rows}</dl>
        </div>
      );
    };
    const reviewRows: Record<ScholarshipId, [string, string][]> = {
      need: [
        ["n_income", "Household income"],
        ["n_amount", "Amount requested"],
        ["n_fund", "Funding plan"],
        ["n_itr", "Income proof"],
        ["n_cert", "Income certificate"],
        ["n_bank", "Bank statements"],
      ],
      builder: [
        ["b_name", "Startup"],
        ["b_stage", "Stage"],
        ["b_rev", "Monthly revenue"],
        ["b_deck", "Pitch deck"],
        ["b_inc", "Registration proof"],
        ["b_trac", "Traction proof"],
      ],
      beyond: [
        ["a_12", "Class 12 score"],
        ["a_ug", "UG score"],
        ["a_rank", "Rank / distinction"],
        ["a_marks", "Transcripts"],
        ["a_cv", "Resume"],
      ],
    };
    const anyMissing = steps.some((s) => s.k !== "review" && missingFor(d, s.k).length);
    return (
      <Card>
        <Eyebrow>Final step</Eyebrow>
        <h2 className="mt-2 text-[28px] font-bold tracking-[-0.03em] text-ink sm:text-[34px]">Review your application</h2>
        <p className="mt-2 max-w-[640px] text-base text-[#5a6580]">Check everything once. After you submit, the application is locked and sent to the scholarship committee.</p>
        {block(
          "Student details",
          "profile",
          <>
            {row("name", "Name")}
            {row("email", "Email")}
            {row("phone", "Phone")}
            {row("programme", "Programme")}
            {row("cohort", "Cohort")}
          </>,
        )}
        {d.selected.map((id) => {
          const sop = words(d.data[`sop_${id}`]);
          const sopFile = doneFiles(d, `sopf_${id}`).map((f) => f.name).join(", ");
          return block(
            SCHOLARSHIPS[id].name,
            id,
            <>
              {reviewRows[id].map(([k, l]) => row(k, l))}
              <div className="grid border-t border-border-soft text-sm sm:grid-cols-[200px_1fr]">
                <dt className="px-5 pb-0 pt-2.5 text-[#5a6580] sm:py-2.5">Statement of Purpose</dt>
                <dd className={`px-5 pb-2.5 pt-0.5 sm:py-2.5 ${sop || sopFile ? "text-ink" : "italic text-[#9aa3b8]"}`}>
                  {[sop ? `${sop} words written` : "", sopFile].filter(Boolean).join(" · ") || "Not provided"}
                </dd>
              </div>
            </>,
          );
        })}
        {anyMissing && showErrors ? (
          <div className="mt-5 rounded-2xl border border-[#d0453a]/25 bg-[#fff8f7] px-4 py-3 text-sm text-[#a3271d]" role="alert">
            Some sections are incomplete. Use <b>Complete</b> on each section marked missing.
          </div>
        ) : null}
        <label className={`mt-6 flex items-start gap-3 text-sm ${bad("declaration") ? "text-[#a3271d]" : "text-[#5a6580]"}`}>
          <input
            type="checkbox"
            className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-electric-blue"
            checked={d.declaration}
            onChange={(e) => update((x) => ({ ...x, declaration: e.target.checked }))}
          />
          I confirm that the information and documents I have submitted are true and complete. I understand that HiveSchool may verify them, and that any false information will lead to the scholarship being withdrawn.
        </label>
        {submitError ? (
          <p className="mt-4 rounded-xl bg-[#fff8f7] px-4 py-3 text-sm font-medium text-[#a3271d]" role="alert">
            {submitError}
          </p>
        ) : null}
        {actions(true)}
      </Card>
    );
  };

  /* ─── page ─── */

  return (
    <div className="min-h-screen bg-cream font-sans text-ink antialiased">
      <header className="hive-dark-band">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between px-4 py-5 sm:px-6">
          <Image src={hiveLogo} alt="HiveSchool" width={112} height={30} className="h-7 w-auto brightness-0 invert sm:h-8" priority />
          <span className="chip-metallic-dark px-3.5 py-1.5 text-xs font-semibold tracking-wide text-white/85">Scholarship Portal</span>
        </div>
        <div className="mx-auto max-w-[1120px] px-4 pb-32 pt-8 sm:px-6 sm:pt-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-ink">
            <i className="block h-1.5 w-1.5 rounded-full bg-ink" />
            Scholarships 2026–27
          </span>
          <h1 className="mt-6 max-w-[820px] text-[42px] font-bold leading-[1.02] tracking-[-0.045em] sm:text-[60px] lg:text-[68px]">
            <span className="text-spark-gradient">Scholarships,</span>
            <br />
            decided on <span className="font-serif font-semibold italic tracking-[-0.02em] text-accent">merit.</span>
          </h1>
          <p className="mt-4 max-w-[600px] text-[17px] text-white/72">
            Apply for up to two of the three HiveSchool scholarships. Each application is reviewed by the scholarship committee against the documents and statement you submit.
          </p>
        </div>
      </header>

      <main ref={shellRef} className="relative mx-auto -mt-[84px] mb-20 grid max-w-[1120px] items-start gap-6 px-4 sm:px-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {done ? (
          <div className="lg:col-span-2">
            <Card className="text-center !py-14">
              <span className="card-metallic-dark mx-auto mb-6 grid h-20 w-20 place-items-center rounded-full text-accent">
                <Tick size={36} />
              </span>
              <Eyebrow>Application submitted</Eyebrow>
              <h2 className="mt-2 text-[32px] font-bold tracking-[-0.03em] text-ink">Thank you{done.name ? `, ${done.name}` : ""}.</h2>
              <p className="mx-auto mt-2 max-w-[560px] text-base text-[#5a6580]">
                Your application for the {done.selected.map((i) => SCHOLARSHIPS[i].name).join(" and the ")} has been received. Keep your reference number for any questions.
              </p>
              <div className="mt-5 inline-block rounded-xl bg-surface-lavender px-5 py-3 font-mono text-[15px] font-semibold tracking-wider text-ink">Reference: {done.reference}</div>
              <div className="mx-auto mt-9 grid max-w-[760px] grid-cols-2 gap-3 text-left md:grid-cols-4">
                {[
                  ["Submitted", "Today", true],
                  ["Document check", "Within 5 working days", false],
                  ["Committee review", "Scored against the rubric", false],
                  ["Decision", "Shared over email", false],
                ].map(([t, s, on]) => (
                  <div key={String(t)} className={`border-t-[3px] pt-3 text-[13px] text-[#5a6580] ${on ? "border-electric-blue" : "border-border-soft"}`}>
                    <b className="block text-sm text-ink">{t}</b>
                    {s}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : (
          <>
            <aside ref={stepsRef} className="card-metallic-blue flex gap-1.5 overflow-x-auto rounded-[22px] p-3 lg:sticky lg:top-5 lg:block lg:p-5">
              <h4 className="mb-3 hidden px-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#5a6580] lg:block">Your application</h4>
              {steps.map((s, i) => {
                const on = i === step;
                const complete = d ? i < step && !missingFor(d, s.k).length : false;
                const disabled = !d || (i > 0 && !d.selected.length);
                return (
                  <button
                    key={s.k}
                    type="button"
                    disabled={disabled}
                    data-active={on}
                    onClick={() => go(i)}
                    className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-2.5 py-2.5 text-left text-[15px] transition disabled:cursor-default disabled:opacity-45 lg:w-full ${
                      on ? "bg-surface-lavender font-semibold text-ink" : "text-[#5a6580] hover:text-ink"
                    }`}
                  >
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-[1.5px] text-[13px] font-semibold ${
                        on ? "border-electric-blue bg-electric-blue text-white" : complete ? "border-ink bg-ink text-accent" : "border-border-soft"
                      }`}
                    >
                      {complete ? <Tick /> : i + 1}
                    </span>
                    {s.t}
                  </button>
                );
              })}
              <div className="mt-5 hidden border-t border-border-soft px-2 pt-5 text-[13px] text-[#5a6580] lg:block">
                <strong className="mb-1 block text-ink">Before you begin</strong>
                Keep scanned copies of your documents ready as PDF or JPG, up to {MAX_FILE_MB} MB each. Your answers are saved on this device as you go, so you can come back later.
              </div>
            </aside>
            <section className="min-w-0">{view()}</section>
          </>
        )}
      </main>

      <footer className="px-6 pb-10 text-center text-[13px] text-[#5a6580]">HiveSchool · Scholarship Committee</footer>
    </div>
  );
}
