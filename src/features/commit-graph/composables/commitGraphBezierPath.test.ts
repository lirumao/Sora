import { describe, expect, it } from 'vitest'
import { commitGraphBezierPath } from './commitGraphBezierPath'

describe('commitGraphBezierPath', () => {
  it('draws a straight line when X coordinates match', () => {
    expect(commitGraphBezierPath(20, 10, 20, 44, 'straight')).toBe('M20 10 L20 44')
    expect(commitGraphBezierPath(20, 10, 20, 44, 'merge')).toBe('M20 10 L20 44')
  })

  it('draws a smooth cubic Bezier for merge edges', () => {
    const d = commitGraphBezierPath(10, 10, 28, 44, 'merge')
    expect(d).toContain('C')
    expect(d.startsWith('M10 10 ')).toBe(true)
    expect(d.endsWith(' 28 44')).toBe(true)
  })

  it('sweeps tangentially into target node ring when converge lands on a node', () => {
    const d = commitGraphBezierPath(28, 10, 18, 44, 'converge', { landOnNode: true })
    expect(d).toContain('C28 ')
    expect(d.endsWith(' 44 18 44')).toBe(true)
  })

  it('draws a symmetric S-curve for lane changes', () => {
    expect(commitGraphBezierPath(10, 10, 28, 44, 'laneChange')).toBe(
      'M10 10 C10 27 28 27 28 44',
    )
  })
})
