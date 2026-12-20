import { Button, Card, Flex, Stack, Text, TextInput } from '@sanity/ui';
import { insert, set, setIfMissing, useFormValue } from 'sanity';
import type { ArrayOfObjectsInputProps } from 'sanity';
import { newKey, ONE_SIZE } from '../schemas/options';

type StockRow = { _key: string; _type?: string; size?: string; quantity?: number };

/** One quantity box for every size ticked on the product, so nobody has to type size names again. */
export function StockInput(props: ArrayOfObjectsInputProps) {
  const ticked = useFormValue(['sizes']) as string[] | undefined;
  const sizes = ticked?.length ? ticked : [ONE_SIZE];
  const rows = (props.value ?? []) as StockRow[];
  const quantityOf = (size: string) => rows.find((row) => row.size === size)?.quantity ?? 0;
  const total = sizes.reduce((sum, size) => sum + quantityOf(size), 0);

  const change = (size: string, quantity: number) => {
    const next = Math.min(100_000, Math.max(0, Math.floor(quantity) || 0));
    const row = rows.find((entry) => entry.size === size);
    props.onChange(row
      ? set(next, [{ _key: row._key }, 'quantity'])
      : [setIfMissing([]), insert([{ _type: 'productStockLevel', _key: newKey(), size, quantity: next }], 'after', [-1])]);
  };

  return (
    <Card border radius={2} padding={3}>
      <Stack gap={3}>
        {sizes.map((size) => {
          const quantity = quantityOf(size);
          return (
            <Flex align="center" gap={2} key={size}>
              <div style={{ flex: 1 }}><Text weight="medium">{size}</Text></div>
              <Button type="button" mode="ghost" text="−" aria-label={`One less ${size}`} disabled={props.readOnly || quantity === 0} onClick={() => change(size, quantity - 1)} />
              <div style={{ width: 90 }}>
                <TextInput
                  type="number" min={0} step={1} inputMode="numeric" aria-label={`Quantity, ${size}`} readOnly={props.readOnly}
                  value={String(quantity)} onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => change(size, Number(event.currentTarget.value))}
                />
              </div>
              <Button type="button" mode="ghost" text="+" aria-label={`One more ${size}`} disabled={props.readOnly} onClick={() => change(size, quantity + 1)} />
              <div style={{ width: 70 }}><Text size={1} muted>{quantity === 0 ? 'Sold out' : 'In stock'}</Text></div>
            </Flex>
          );
        })}
        <Text size={1} muted>{total} in stock in this colour</Text>
      </Stack>
    </Card>
  );
}
