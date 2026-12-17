import { currentRequestId, runWithRequestId } from './request-context.util';

// Resolves on a later turn of the event loop, so whatever awaits it resumes in a new
// async continuation, as a handler does after a database call.
const nextTurn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

describe('request context', () => {
  it('currentRequestId should return undefined when no request is being handled', () => {
    // Act & Assert
    expect(currentRequestId()).toBeUndefined();
  });

  it('runWithRequestId should expose the ID to the callback when it runs', () => {
    // Act
    const seen = runWithRequestId('req-1', () => currentRequestId());

    // Assert
    expect(seen).toBe('req-1');
  });

  it('runWithRequestId should keep the ID across awaits when the callback is async', async () => {
    // Act
    const seen = await runWithRequestId('req-1', async () => {
      await nextTurn();
      return currentRequestId();
    });

    // Assert
    expect(seen).toBe('req-1');
  });

  it('runWithRequestId should keep each ID to its own request when two requests interleave', async () => {
    // Arrange — each request reads its ID only after the other one has started
    const handle = (requestId: string): Promise<string | undefined> =>
      runWithRequestId(requestId, async () => {
        await nextTurn();
        return currentRequestId();
      });

    // Act
    const seen = await Promise.all([handle('req-1'), handle('req-2')]);

    // Assert
    expect(seen).toEqual(['req-1', 'req-2']);
  });

  it('currentRequestId should return undefined when the request has finished', async () => {
    // Arrange
    await runWithRequestId('req-1', () => nextTurn());

    // Act & Assert
    expect(currentRequestId()).toBeUndefined();
  });
});
