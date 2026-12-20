import { Button, Card, Stack, Text } from '@sanity/ui';
import { set, useFormValue } from 'sanity';
import type { ArrayOfObjectsInputProps } from 'sanity';
import { colourName } from '../../src/lib/colours';
import { newKey, ONE_SIZE } from '../schemas/options';

/** The colour cards, plus a one-click way to turn an older item's plain swatches into cards. */
export function ColoursInput(props: ArrayOfObjectsInputProps) {
  const oldColours = useFormValue(['colours']) as string[] | undefined;
  const sizes = useFormValue(['sizes']) as string[] | undefined;
  const mainImage = useFormValue(['mainImage']);
  const canConvert = !props.value?.length && Boolean(oldColours?.length);

  const convert = () => props.onChange(set((oldColours ?? []).map((hex, index) => ({
    _type: 'productColorVariant', _key: newKey(), name: colourName(hex), hex,
    // The main photo shows the first colour. Any others need their own.
    ...(index === 0 && mainImage ? { image: mainImage } : {}),
    stockBySize: (sizes?.length ? sizes : [ONE_SIZE]).map((size) => ({ _type: 'productStockLevel', _key: newKey(), size, quantity: 0 }))
  }))));

  return (
    <Stack gap={3}>
      {canConvert && (
        <Card tone="caution" border radius={2} padding={3}>
          <Stack gap={3}>
            <Text size={1}>This item has no stock yet, so it shows as sold out.</Text>
            <Button type="button" tone="primary" text="Set up colour and stock" disabled={props.readOnly} onClick={convert} />
          </Stack>
        </Card>
      )}
      {props.renderDefault(props)}
    </Stack>
  );
}
