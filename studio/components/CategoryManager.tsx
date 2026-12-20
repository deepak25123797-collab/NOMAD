import { useEffect, useImperativeHandle, useState } from 'react';
import type { Ref } from 'react';
import { CheckmarkIcon } from '@sanity/icons/Checkmark';
import { CloseIcon } from '@sanity/icons/Close';
import { EditIcon } from '@sanity/icons/Edit';
import { FolderIcon } from '@sanity/icons/Folder';
import { TrashIcon } from '@sanity/icons/Trash';
import { Button, Card, Flex, Text, TextInput } from '@sanity/ui';
import { useClient } from 'sanity';
import { usePaneRouter } from 'sanity/structure';
import { sectionSlug } from '../../src/lib/sections';
import { ALL_PRODUCTS, API_VERSION, categoriesQuery, categoryId, changeCategories, findCategory, namesOf } from '../categories';
import type { StoredCategories } from '../categories';

type Props = { childItemId?: string; ref?: Ref<{ actionHandlers: { add: () => void } }> };
class UserError extends Error {}

function NameForm({ start, busy, onSave, onCancel }: { start: string; busy: boolean; onSave: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState(start);
  const save = () => { if (!busy && name.trim()) onSave(name.trim().replace(/\s+/g, ' ')); };
  return (
    <Flex align="center" gap={1} padding={1}>
      <div style={{ flex: 1 }}>
        <TextInput
          autoFocus fontSize={1} padding={2} value={name} maxLength={40} placeholder="Category name" aria-label="Category name" readOnly={busy}
          onChange={(event) => setName(event.currentTarget.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') save(); else if (event.key === 'Escape') onCancel(); }}
        />
      </div>
      <Button type="button" mode="bleed" tone="positive" fontSize={1} padding={2} icon={CheckmarkIcon} title="Save" aria-label="Save" disabled={busy || !name.trim()} onClick={save} />
      <Button type="button" mode="bleed" fontSize={1} padding={2} icon={CloseIcon} title="Cancel" aria-label="Cancel" disabled={busy} onClick={onCancel} />
    </Flex>
  );
}

/** The Products list. The + in its top bar adds a category; each category can be renamed or removed. Changes save straight away. */
export function CategoryManager({ childItemId, ref }: Props) {
  const client = useClient({ apiVersion: API_VERSION });
  const { ChildLink } = usePaneRouter();
  const [names, setNames] = useState<string[] | null>(null);
  // The category being renamed, or '' while adding a new one.
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: '', bad: false });

  // Studio calls this when the + in the top bar is pressed.
  useImperativeHandle(ref, () => ({ actionHandlers: { add: () => { setMessage({ text: '', bad: false }); setEditing(''); } } }), []);

  useEffect(() => {
    const failed = () => setMessage({ text: 'The categories did not load. Check your internet and reload.', bad: true });
    const load = () => client.fetch<StoredCategories>(categoriesQuery).then((stored) => setNames(namesOf(stored))).catch(failed);
    void load();
    // Keeps the list right when it is changed in Admin or in another window.
    const changes = client.listen('*[_id == "shopCategories"]', {}, { visibility: 'query', includeResult: false })
      .subscribe({ next: () => void load(), error: () => undefined });
    return () => changes.unsubscribe();
  }, [client]);

  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    try {
      setMessage({ text: await work(), bad: false });
    } catch (error) {
      setMessage({ text: error instanceof UserError ? error.message : 'That did not save. Check your internet and try again.', bad: true });
    } finally {
      setBusy(false);
    }
  };

  const save = (old: string, name: string) => run(async () => {
    if (name.length < 2 || !sectionSlug(name)) throw new UserError('Type a name with at least 2 letters.');
    // Drafts count too: publishing one would bring the old name back.
    const items = old ? await client.fetch<string[]>('*[_type == "product" && category == $old]._id', { old }, { perspective: 'raw' }) : [];
    setNames(await changeCategories(client, (list) => {
      const existing = findCategory(list, name);
      if (existing && existing !== old) throw new UserError(`${existing} is already in the list.`);
      return old ? list.map((entry) => entry === old ? name : entry) : [...list, name];
    }, (transaction) => items.reduce((all, id) => all.patch(id, (patch) => patch.set({ category: name })), transaction)));
    setEditing(null);
    return old ? `${old} is now ${name}.` : `${name} is added.`;
  });

  const remove = (name: string) => run(async () => {
    const titles = await client.fetch<string[]>('array::unique(*[_type == "product" && category == $name].title)', { name }, { perspective: 'raw' });
    if (titles.length) {
      throw new UserError(`${name} is still used by ${titles.slice(0, 3).join(', ')}${titles.length > 3 ? ` and ${titles.length - 3} more` : ''}. Choose another category in those items and publish them, then remove it.`);
    }
    setNames(await changeCategories(client, (list) => list.filter((entry) => entry !== name)));
    return `${name} is removed.`;
  });

  const row = (id: string, title: string) => (
    <div className="category-link">
      <ChildLink childId={id}>
        <Flex align="center" gap={3} padding={3}>
          <Text size={1} muted><FolderIcon /></Text>
          <Text size={1} weight="medium" textOverflow="ellipsis">{title}</Text>
        </Flex>
      </ChildLink>
    </div>
  );

  return (
    <div style={{ padding: 8 }}>
      <style>{'.category-link { flex: 1; min-width: 0 } .category-link a { display: block; color: inherit; text-decoration: none }'}</style>
      <Card radius={2} tone={childItemId === ALL_PRODUCTS ? 'primary' : 'default'}><Flex>{row(ALL_PRODUCTS, 'All products')}</Flex></Card>
      <Card borderTop marginY={2} />
      <div role="status">{message.text && <Card tone={message.bad ? 'critical' : 'positive'} radius={2} padding={3} marginBottom={2}><Text size={1}>{message.text}</Text></Card>}</div>
      {editing === '' && <NameForm start="" busy={busy} onSave={(name) => void save('', name)} onCancel={() => setEditing(null)} />}
      {names?.map((name) => {
        const id = categoryId(name);
        if (editing === name) return <NameForm key={name} start={name} busy={busy} onSave={(next) => void save(name, next)} onCancel={() => setEditing(null)} />;
        return (
          <Card key={name} radius={2} tone={childItemId === id ? 'primary' : 'default'}>
            <Flex align="center" gap={1} paddingRight={1}>
              {row(id, name)}
              <Button type="button" mode="bleed" fontSize={1} padding={2} icon={EditIcon} title="Rename" aria-label={`Rename ${name}`} disabled={busy} onClick={() => { setMessage({ text: '', bad: false }); setEditing(name); }} />
              <Button type="button" mode="bleed" tone="critical" fontSize={1} padding={2} icon={TrashIcon} title="Remove" aria-label={`Remove ${name}`} disabled={busy} onClick={() => void remove(name)} />
            </Flex>
          </Card>
        );
      })}
    </div>
  );
}
