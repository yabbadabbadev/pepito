/**
 * Runs an async assertion expected to reject and returns its error message.
 * Throws if the assertion unexpectedly passes, preventing silent false
 * positives when testing failure output.
 */
export async function expectFailure(
  assertion: () => Promise<unknown>,
): Promise<string> {
  try {
    await assertion()
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  throw new Error('Expected assertion to fail, but it passed')
}
