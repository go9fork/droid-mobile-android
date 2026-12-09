import { screen } from '@testing-library/react';

interface Clicker {
  click(element: Element): Promise<void>;
}

/** Opens a themed Select (`components/Select.tsx`) and picks one of its options. */
export async function chooseOption(
  user: Clicker,
  testId: string,
  value: string | number,
): Promise<void> {
  await user.click(screen.getByTestId(testId));
  await user.click(await screen.findByTestId(`${testId}-option-${String(value)}`));
}
