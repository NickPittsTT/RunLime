import AsyncStorage from '@react-native-async-storage/async-storage';
import { MAP_STYLES, type MapStyleId } from '@runlime/shared/events';
import { useEffect, useState } from 'react';

const KEY = 'map-style';
const isStyle = (v: string | null): v is MapStyleId => v !== null && Object.hasOwn(MAP_STYLES, v);

/** 21-07: the map view last chosen, kept on this phone. */
export function useMapStyle(): [MapStyleId, (id: MapStyleId) => void] {
  const [style, setStyle] = useState<MapStyleId>('outdoors');
  useEffect(() => {
    let on = true;
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (on && isStyle(v)) setStyle(v);
      })
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, []);
  return [
    style,
    (id) => {
      setStyle(id);
      void AsyncStorage.setItem(KEY, id).catch(() => undefined);
    },
  ];
}
