"use client";

import { useState } from "react";
import Icon, { type IconName } from "./icons";
import MediaManager, { type MediaItem, type PhotoOwner } from "./MediaManager";
import { api, fmtMoney, messageOf } from "./client";
import { AddButton, Chips, Empty, Field, FormFooter, ListState, PageHead, Sheet, Switch, useFeedback, useList } from "./ui";

type Value = string | number | boolean | null;
type Item = { id: number; name: string; media?: MediaItem[] } & Record<string, Value | MediaItem[] | undefined>;
type Draft = Record<string, Value | undefined> & { id?: number };

type FieldDef = {
  key: string;
  label: string;
  type: "text" | "textarea" | "money" | "number" | "select" | "switch";
  required?: boolean;
  half?: boolean;
  placeholder?: string;
  hint?: string;
  maxLength?: number;
  options?: { value: string; label: string }[];
};

export type CatalogConfig = {
  title: string;
  noun: string;
  icon: IconName;
  endpoint: string;
  photos?: PhotoOwner;
  fields: FieldDef[];
  blank: Draft;
  /** Boolean column deciding whether the item is on the website. */
  visibleKey: string;
  hiddenLabel?: string;
  meta: (item: Item) => string;
  priced?: boolean;
  groupBy?: { key: string; label: string; options: { value: string; label: string }[] };
};

const UNITS: Record<string, string> = { per_person: "per person", per_hour: "per hour", per_session: "per session", flat: "flat rate" };
export const UNIT_OPTIONS = [
  { value: "per_person", label: "Per person" },
  { value: "per_hour", label: "Per hour" },
  { value: "per_session", label: "Per session" },
  { value: "flat", label: "Flat rate" },
];
export const ORDER_FIELD: FieldDef = { key: "sortOrder", label: "Position on the page", type: "number", hint: "Lower numbers come first." };

/** List + edit sheet shared by every simple website section. */
export default function CatalogPage({ config }: { config: CatalogConfig }) {
  const { toast, confirm } = useFeedback();
  const { items, loading, error, reload } = useList<Item>(config.endpoint);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [group, setGroup] = useState("all");
  const { noun, visibleKey, groupBy } = config;
  const shown = groupBy && group !== "all" ? items.filter((i) => i[groupBy.key] === group) : items;

  const edit = (item: Item) => {
    const next: Draft = { id: item.id };
    for (const f of config.fields) next[f.key] = (item[f.key] as Value | undefined) ?? (f.type === "switch" ? false : "");
    setDraft(next);
  };
  const add = () => setDraft({ ...config.blank, ...(groupBy && group !== "all" ? { [groupBy.key]: group } : {}) });
  const save = async () => {
    if (!draft) return;
    const isNew = !draft.id;
    const saved = await api<Item>(isNew ? config.endpoint : `${config.endpoint}/${draft.id}`, isNew ? "POST" : "PATCH", draft);
    // A new item with photos stays open, because photos need something to belong to.
    if (isNew && config.photos) {
      setDraft({ ...draft, id: saved.id });
      toast("Saved. Now add photos.");
    } else {
      setDraft(null);
      toast("Saved");
    }
    await reload();
  };
  const remove = async () => {
    if (!draft?.id) return;
    if ((await confirm({ title: `Delete "${draft.name}"?`, body: "This can't be undone.", action: "Delete", danger: true })) === null) return;
    try {
      await api(`${config.endpoint}/${draft.id}`, "DELETE");
      setDraft(null);
      toast("Deleted");
      await reload();
    } catch (err) {
      toast(messageOf(err), true);
    }
  };

  return (
    <>
      <PageHead title={config.title}><AddButton onClick={add}>Add</AddButton></PageHead>
      {groupBy && items.length > 0 && (
        <Chips label={groupBy.label} value={group} onChange={setGroup}
          options={[{ key: "all", label: "All", count: items.length }, ...groupBy.options
            .map((o) => ({ key: o.value, label: o.label, count: items.filter((i) => i[groupBy.key] === o.value).length }))
            .filter((o) => o.count > 0)]} />
      )}
      <ListState loading={loading} error={error} reload={reload} isEmpty={shown.length === 0}
        empty={<Empty icon={config.icon} title={`No ${noun} yet`}><button className="btn" onClick={add}>Add the first one</button></Empty>}>
        <ul className="list">
          {shown.map((item) => (
            <li key={item.id}>
              <button className={`row ${item[visibleKey] ? "" : "off"}`} onClick={() => edit(item)}>
                {config.photos && (item.media?.[0]
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img className="thumb" src={item.media[0].url} alt="" loading="lazy" />
                  : <span className="thumb"><Icon name="photo" /></span>)}
                <span className="body"><span className="title">{item.name}</span><span className="meta clamp">{config.meta(item)}</span></span>
                <span className="end">
                  {config.priced && <span className="num">{item.price === null ? "" : Number(item.price) === 0 ? "Free" : fmtMoney(item.price as string)}</span>}
                  {!item[visibleKey] && <span className="tag">{config.hiddenLabel ?? "Hidden"}</span>}
                </span>
                <Icon name="right" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </ListState>

      {draft && (
        <Sheet key={draft.id ?? "new"} title={draft.id ? `Edit ${noun}` : `Add ${noun}`} onClose={() => setDraft(null)} onSubmit={save}
          footer={<FormFooter onDelete={draft.id ? remove : undefined} saveLabel={!draft.id && config.photos ? "Save and add photos" : "Save"} />}>
          <div className="fields two">
            {config.fields.map((f) => <DraftField key={f.key} field={f} value={draft[f.key]} onChange={(v) => setDraft((d) => d && { ...d, [f.key]: v })} />)}
          </div>
          {config.photos && draft.id && <MediaManager entityType={config.photos} entityId={draft.id} onChange={reload} />}
        </Sheet>
      )}
    </>
  );
}

function DraftField({ field: f, value, onChange }: { field: FieldDef; value: Value | undefined; onChange: (v: Value) => void }) {
  if (f.type === "switch") return <Switch label={f.label} note={f.hint} checked={!!value} onChange={onChange} />;
  const common = {
    value: String(value ?? ""),
    required: f.required,
    placeholder: f.placeholder,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange(e.target.value),
  };
  return (
    <Field label={f.label} optional={!f.required && f.type !== "number" && f.type !== "select"} hint={f.hint} full={!f.half}>
      {(id) =>
        f.type === "textarea" ? <textarea id={id} rows={4} {...common} />
        : f.type === "select" ? <select id={id} {...common}>{f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        : f.type === "money" ? <div className="affix"><span>$</span><input id={id} type="number" inputMode="decimal" step="0.01" min={0} {...common} /></div>
        : f.type === "number" ? <input id={id} type="number" inputMode="numeric" {...common} />
        : <input id={id} type="text" maxLength={f.maxLength} {...common} />}
    </Field>
  );
}

export const unitLabel = (unit: unknown) => UNITS[String(unit)] ?? "";
