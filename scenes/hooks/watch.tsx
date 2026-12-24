import type { ClientSurface } from 'claude-code'

/**
 * Draws nothing. It sits beside the message box and says when the window comes to
 * the front or leaves it, which a backdrop can't tell by itself.
 */
export default function Watch(_props: null, surface: ClientSurface<boolean>) {
  const { Box } = surface.elements
  const isFront = surface.isWindowFocused

  if (surface.state !== isFront) {
    surface.setState(isFront)
    surface.post({ isFront })
  }

  return <Box width={0} height={0} />
}
