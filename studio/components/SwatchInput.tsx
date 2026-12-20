import { Flex } from '@sanity/ui';
import { set } from 'sanity';
import type { StringInputProps } from 'sanity';

/** A colour picker beside the code, so nobody needs to know hex values. */
export function SwatchInput(props: StringInputProps) {
  return (
    <Flex align="center" gap={2}>
      <input
        type="color" aria-label="Pick the colour" disabled={props.readOnly} value={/^#[0-9a-f]{6}$/i.test(props.value ?? '') ? props.value : '#8a8d91'}
        onChange={(event) => props.onChange(set(event.currentTarget.value))} style={{ width: 48, height: 35, padding: 2 }}
      />
      <div style={{ flex: 1 }}>{props.renderDefault(props)}</div>
    </Flex>
  );
}
