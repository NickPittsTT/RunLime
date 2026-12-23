import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ScrollView, View } from 'react-native';
import { FoldHeader } from '@/components/FoldHeader';
import { MENU_TAP_GUARD_MS, SideMenu } from '@/components/SideMenu';
import { Screen } from '@/components/ui';

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

// Found by emulator run 51365934947 (Part 3, Q14 and Q15): opening a group closes the open one above it, so the page
// moved up and the first rows of the new group were off the screen. Its heading must come back into view.
type Measure = (to: unknown, ok: (x: number, y: number, w: number, h: number) => void) => void;
const methods = (View as unknown as { prototype: { measureLayout: jest.Mock } }).prototype;
/** Where the heading ends up once the group above it has closed. */
const headingAt = (y: number) => methods.measureLayout.mockImplementation(((_to, ok) => ok(0, y, 360, 52)) as Measure);
const scrolledTo = () => (screen.UNSAFE_getByType(ScrollView).instance as { scrollTo: jest.Mock }).scrollTo;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 250)); });
/** The list is 700 high and scrolled down by 900. */
function scrolled(testID: string) {
  const list = screen.getByTestId(testID);
  fireEvent(list, 'layout', { nativeEvent: { layout: { height: 700 } } });
  fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 0, y: 900 } } });
}
beforeEach(() => jest.clearAllMocks());
afterEach(() => methods.measureLayout.mockReset());

const Fold = ({ open }: { open: boolean }) => <Screen testID="page"><View><FoldHeader title="Strength" expanded={open} onPress={() => undefined} /></View></Screen>;

describe('a group that opens stays in view', () => {
  it('on a page: the heading that moved off the top is scrolled back', async () => {
    headingAt(300);
    render(<Fold open={false} />);
    scrolled('page');
    await settle();
    expect(scrolledTo()).not.toHaveBeenCalled();
    screen.rerender(<Fold open />);
    await settle();
    expect(scrolledTo()).toHaveBeenCalledWith({ y: 284, animated: true });
  });
  it('a heading that is still on the screen does not move, and closing never scrolls', async () => {
    headingAt(1200);
    render(<Fold open={false} />);
    scrolled('page');
    screen.rerender(<Fold open />);
    await settle();
    headingAt(300);
    screen.rerender(<Fold open={false} />);
    await settle();
    expect(scrolledTo()).not.toHaveBeenCalled();
  });
  it('in the side menu too', async () => {
    const at = Date.now();
    const now = jest.spyOn(Date, 'now').mockReturnValue(at);
    headingAt(300);
    render(<SideMenu open onClose={() => undefined} name="Ana" nickname={null} stat="" onProfile={() => undefined} items={[]} groups={[{ key: 'coach', title: 'Coach', icon: 'fitness-outline', items: [] }]} />);
    now.mockRestore();
    await act(async () => { await new Promise((r) => setTimeout(r, MENU_TAP_GUARD_MS + 50)); });
    scrolled('menu-list');
    fireEvent.press(screen.getByRole('button', { name: 'Coach' }));
    await settle();
    expect(scrolledTo()).toHaveBeenCalledWith({ y: 284, animated: true });
  });
});
