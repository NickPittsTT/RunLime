import { render } from '@testing-library/react-native';
import { BRAND_PANEL, BrandLogo } from '@/components/BrandLogo';

describe('interim logo (message 2026-12-14-02)', () => {
  it('is announced as RunLime and always sits on its dark panel', () => {
    const { getByLabelText } = render(<BrandLogo size={96} />);
    const logo = getByLabelText('RunLime');
    expect(logo.props.style).toEqual(expect.objectContaining({ backgroundColor: BRAND_PANEL }));
  });
});
