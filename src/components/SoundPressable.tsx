import {
  createContext,
  forwardRef,
  useContext,
  type ComponentRef,
  type PropsWithChildren,
  type ComponentPropsWithoutRef,
} from 'react';
import { Pressable } from 'react-native';
import { useCue } from '../motion/useCue';

const Selection = createContext<() => void>(() => {});
export function useSelectionSound() {
  return useContext(Selection);
}
export function SoundProvider({ children }: PropsWithChildren) {
  const select = useCue('select');
  return <Selection.Provider value={select}>{children}</Selection.Provider>;
}
export const SoundPressable = forwardRef<
  ComponentRef<typeof Pressable>,
  ComponentPropsWithoutRef<typeof Pressable>
>(function SoundPressable({ onPress, ...props }, ref) {
  const select = useContext(Selection);
  return (
    <Pressable
      {...props}
      ref={ref}
      onPress={
        onPress
          ? (event) => {
              onPress(event);
              select();
            }
          : undefined
      }
    />
  );
});
