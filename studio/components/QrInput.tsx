import { useRef, useState } from 'react';
import { Button, Card, Flex, Stack, Text } from '@sanity/ui';
import { set, unset } from 'sanity';
import type { StringInputProps } from 'sanity';
import { readWalletQr, walletDetails } from '../../src/lib/readQr';
import type { Wallet } from '../../src/lib/readQr';

/** Reads the owner's own QR from a screenshot. Only the text inside the code is saved. */
function QrInput({ value, onChange, readOnly, wallet }: StringInputProps & { wallet: Wallet }) {
  const file = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState('');
  const { number, name } = walletDetails(value ?? '');

  const read = async (picture: File | undefined) => {
    if (!picture) return;
    setProblem('');
    try {
      onChange(set((await readWalletQr(picture, wallet)).code));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'That picture could not be read.');
    }
  };

  return (
    <Card border radius={2} padding={3}>
      <Stack gap={3}>
        <Text size={1}>{value
          ? `QR saved${number ? ` for ${[name, number].filter(Boolean).join(', ')}` : ''}. Customers see it on their order page.`
          : `No QR yet, so customers only see your number. Open your own QR in the ${wallet} app, take a screenshot and add it here.`}</Text>
        <Flex gap={2}>
          <Button type="button" mode="ghost" text={value ? 'Change QR' : 'Add QR screenshot'} disabled={readOnly} onClick={() => file.current?.click()} />
          {value && <Button type="button" mode="bleed" tone="critical" text="Remove" disabled={readOnly} onClick={() => onChange(unset())} />}
        </Flex>
        <input ref={file} type="file" accept="image/*" hidden onChange={(event) => { void read(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
        {problem && <Card tone="critical" padding={2} radius={2} role="alert"><Text size={1}>{problem}</Text></Card>}
      </Stack>
    </Card>
  );
}

export const EsewaQrInput = (props: StringInputProps) => <QrInput {...props} wallet="eSewa" />;
export const KhaltiQrInput = (props: StringInputProps) => <QrInput {...props} wallet="Khalti" />;
