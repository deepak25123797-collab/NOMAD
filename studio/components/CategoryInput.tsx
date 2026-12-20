import { useEffect, useState } from 'react';
import { Button, Stack, Text } from '@sanity/ui';
import { set, useClient } from 'sanity';
import type { StringInputProps } from 'sanity';
import { API_VERSION, categoriesQuery, namesOf } from '../categories';
import type { StoredCategories } from '../categories';

/** Pick one of the saved categories. The list itself is changed in CategoryManager. */
export function CategoryInput({ value, onChange, readOnly, elementProps }: StringInputProps) {
  const client = useClient({ apiVersion: API_VERSION });
  const [names, setNames] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    client.fetch<StoredCategories>(categoriesQuery)
      .then((stored) => { if (current) setNames(namesOf(stored)); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [client]);

  // An item keeps showing its own category even if the list lost it.
  const shown = value && !names.includes(value) ? [...names, value] : names;
  const { id, ref, onFocus, onBlur } = elementProps;

  return (
    <Stack gap={3}>
      <div role="group" aria-label="Category" tabIndex={-1} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, outline: 'none' }} {...{ id, ref, onFocus, onBlur }}>
        {shown.map((name) => (
          <Button type="button" key={name} mode={name === value ? 'default' : 'ghost'} tone={name === value ? 'primary' : 'default'} text={name} aria-pressed={name === value} disabled={readOnly} onClick={() => onChange(set(name))} />
        ))}
      </div>
      {failed && <Text size={1}>The category list did not load. Check your internet and reload.</Text>}
    </Stack>
  );
}
