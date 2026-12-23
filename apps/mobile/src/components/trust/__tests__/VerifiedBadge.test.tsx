/// <reference types="jest" />
import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ThemeProvider } from '@/theme/ThemeContext';

import { VerifiedBadge } from '../VerifiedBadge';

async function renderWithTheme(ui: ReactNode) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

describe('VerifiedBadge', () => {
  it('renders the pill only for verified members', async () => {
    const view = await renderWithTheme(<VerifiedBadge verified />);
    expect(view.getByText('ID verified')).toBeTruthy();
    view.unmount();

    const view2 = await renderWithTheme(<VerifiedBadge verified={false} />);
    expect(screen.queryByText('ID verified')).toBeNull();
    view2.unmount();
  });
});
