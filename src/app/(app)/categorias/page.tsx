"use client";

import { Plus, Tags, Trash2 } from "lucide-react";
import { useState } from "react";
import { useData } from "@/components/data-provider";
import { autoIcon, EntityIcon, IconPicker, iconPatch } from "@/components/icons";
import { Button, ColorPicker, EmptyState, ErrorBox, Field, IconButton, MoneyInput, PageHeader, Segmented, Sheet } from "@/components/ui";
import { deleteCategory, saveBudget, saveCategory } from "@/lib/api";
import { COST_GROUPS } from "@/lib/company";
import { formatMoney } from "@/lib/money";
import type { Category, CategoryKind, CostGroup } from "@/lib/types";

export default function CategoriasPage() {
  const { categories, transactions, budgets } = useData();
  const limitOf = (id: string) => budgets.find((b) => b.category_id === id)?.amount ?? null;
  const [kind, setKind] = useState<CategoryKind>("expense");
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const list = categories.filter((c) => c.kind === kind);
  const usage = (id: string) => transactions.filter((t) => t.category_id === id).length;

  return (
    <>
      <PageHeader
        title="Categorias"
        back="/mais"
        action={
          <IconButton label="Nova categoria" onClick={() => setEditing("new")} className="fill shrink-0 !text-on-fill">
            <Plus className="size-5" />
          </IconButton>
        }
      />
      <Segmented<CategoryKind>
        label="Tipo de categoria"
        value={kind}
        onChange={setKind}
        options={[
          { value: "expense", label: "Despesas" },
          { value: "income", label: "Receitas" },
        ]}
      />
      <div className="card mt-4 divide-y divide-line overflow-hidden">
        {list.length === 0 ? (
          <EmptyState icon={<Tags className="size-6" />} title="Nenhuma categoria" />
        ) : (
          list.map((c) => (
            <button key={c.id} onClick={() => setEditing(c)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-surface-2">
              <EntityIcon icon={c.icon} name={c.name} color={c.color} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{c.name}</span>
                {limitOf(c.id) ? <span className="block text-xs text-muted">Limite de {formatMoney(limitOf(c.id)!)} por mês</span> : null}
              </span>
              <span className="text-xs text-muted">{usage(c.id)} lanç.</span>
            </button>
          ))
        )}
      </div>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nova categoria" : "Editar categoria"}>
        {editing !== null ? (
          <CategoryForm category={editing === "new" ? undefined : editing} kind={kind} usage={editing === "new" ? 0 : usage(editing.id)} onDone={() => setEditing(null)} />
        ) : null}
      </Sheet>
    </>
  );
}

function CategoryForm({ category, kind, usage, onDone }: { category?: Category; kind: CategoryKind; usage: number; onDone: () => void }) {
  const { reload, budgets, planningReady, ledger } = useData();
  const [name, setName] = useState(category?.name ?? "");
  const currentLimit = category ? budgets.find((b) => b.category_id === category.id)?.amount ?? null : null;
  const [limit, setLimit] = useState<number | null>(currentLimit);
  const isExpense = (category?.kind ?? kind) === "expense";
  const [group, setGroup] = useState<CostGroup>(category?.cost_group ?? "other");
  const grouped = isExpense && ledger.company !== null;
  const [color, setColor] = useState(category?.color ?? "#2F6FB0");
  const [icon, setIcon] = useState<string | null>(category?.icon ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await reload();
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro.");
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setError("Informe o nome.");
        run(async () => {
          const id = await saveCategory({ name: name.trim(), kind: category?.kind ?? kind, color, ...(grouped ? { cost_group: group } : {}), ...iconPatch(category?.icon, icon) }, category?.id);
          if (isExpense && planningReady && (limit ?? null) !== currentLimit) await saveBudget(id, limit);
        });
      }}
      className="space-y-4"
    >
      <Field label="Nome">{(id) => <input id={id} className="field" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      {grouped ? (
        <Field label="Grupo de custo" hint="Em qual bloco do Início esta categoria soma.">
          {(id) => (
            <select id={id} className="field" value={group} onChange={(e) => setGroup(e.target.value as CostGroup)}>
              {COST_GROUPS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : null}
      <Field label="Cor">{() => <ColorPicker value={color} onChange={setColor} />}</Field>
      <Field label="Ícone">{() => <IconPicker value={icon} onChange={setIcon} color={color} suggested={autoIcon(name)} brands="last" />}</Field>
      {isExpense && planningReady ? (
        <Field label="Limite por mês (opcional)" hint="O início avisa quando o gasto chegar a 80% e quando passar do limite. Vazio: sem limite.">
          {(id) => <MoneyInput id={id} value={limit} onChange={setLimit} />}
        </Field>
      ) : null}
      <ErrorBox>{error}</ErrorBox>
      <Button type="submit" loading={busy} className="w-full">
        Salvar
      </Button>
      {category ? (
        <Button
          type="button"
          variant="danger"
          className="w-full"
          disabled={busy}
          onClick={() => {
            const msg = usage
              ? `Excluir "${category.name}"? ${usage} lançamentos ficarão sem categoria.`
              : `Excluir "${category.name}"?`;
            if (window.confirm(msg)) run(() => deleteCategory(category.id));
          }}
        >
          <Trash2 className="size-4" /> Excluir categoria
        </Button>
      ) : null}
    </form>
  );
}
