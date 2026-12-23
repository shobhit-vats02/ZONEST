/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { ThemeProvider } from '@/theme/ThemeContext';

import { Avatar, getInitials } from '../shared/Avatar';
import { Button } from '../ui/Button';
import { SelectorCard } from '../ui/Card';
import { TextField } from '../ui/TextField';
import { ZText } from '../ui/ZText';

async function renderWithTheme(ui: ReactNode) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

describe('Button', () => {
  it('fires onPress when tapped', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button title="Save changes" onPress={onPress} />);
    fireEvent.press(screen.getByLabelText('Save changes'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button title="Save changes" onPress={onPress} disabled />);
    fireEvent.press(screen.getByLabelText('Save changes'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows loading state and blocks taps while loading', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button title="Saving" onPress={onPress} loading />);
    expect(screen.getByLabelText('Loading')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Saving'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  it('renders label/placeholder and reports text changes', async () => {
    const onChangeText = jest.fn();
    await renderWithTheme(
      <TextField label="Email" placeholder="you@example.com" value="" onChangeText={onChangeText} />,
    );
    expect(screen.getByText('Email')).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'a@b.co');
    expect(onChangeText).toHaveBeenCalledWith('a@b.co');
  });

  it('shows the error message', async () => {
    await renderWithTheme(
      <TextField label="Email" value="bad" onChangeText={() => undefined} error="Enter a valid email address." />,
    );
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
  });
});

describe('SelectorCard', () => {
  it('exposes checked state and fires onPress', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <SelectorCard
        title="Wi-Fi included"
        description="Fast fibre"
        icon={<Text>i</Text>}
        selected
        onPress={onPress}
      />,
    );
    const card = screen.getByLabelText('Wi-Fi included');
    expect(card.props.accessibilityState).toEqual({ checked: true });
    fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Avatar initials + ZText', () => {
  it('getInitials handles names and blanks', async () => {
    expect(getInitials('Ada Lovelace')).toBe('AL');
    expect(getInitials('Cher')).toBe('C');
    expect(getInitials('')).toBe('Z');
    expect(getInitials(null)).toBe('Z');
  });

  it('Avatar fallback renders initials without a photo', async () => {
    await renderWithTheme(<Avatar name="Ada Lovelace" />);
    expect(screen.getByText('AL')).toBeTruthy();
  });

  it('ZText renders children', async () => {
    await renderWithTheme(<ZText variant="heading">Find your home.</ZText>);
    expect(screen.getByText('Find your home.')).toBeTruthy();
  });
});
