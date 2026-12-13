import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Chip, T } from '@/components/ui';
import { loadShoes, setRunShoe, type Shoe } from '@/lib/shoes';

/** Slice 6.17: choose which pair a run was in. Shown only once the runner has added shoes. Key it by run + shoe so a reload resets it. */
export function RunShoePicker({ runId, shoeId }: { runId: string; shoeId: string | null | undefined }) {
  const [shoes, setShoes] = useState<Shoe[] | null>(null);
  const [current, setCurrent] = useState<string | null>(shoeId ?? null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void loadShoes().then(setShoes);
  }, []);
  if (!shoes || shoes.length === 0) return null;
  const choices = shoes.filter((s) => !s.retired || s.id === current);
  async function pick(id: string | null) {
    const before = current;
    setCurrent(id);
    setFailed(false);
    try {
      await setRunShoe(runId, id);
    } catch {
      setCurrent(before);
      setFailed(true);
    }
  }
  return (
    <View testID="run-shoes" style={{ gap: 6 }}>
      <T variant="title">Shoes</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {choices.map((s) => (
          <Chip key={s.id} label={s.name} selected={current === s.id} onPress={() => void pick(s.id)} />
        ))}
        <Chip label="None" selected={current === null} onPress={() => void pick(null)} />
      </View>
      {failed ? <T variant="caption">Couldn&apos;t change the shoes. Check your connection and try again.</T> : null}
    </View>
  );
}
