/** The shortest of several runs: a busy machine slows down only some */
export const bestTime = (run: () => void, runs = 5): number =>
    Math.min(
        ...Array.from({ length: runs }, () => {
            const start = performance.now();
            run();
            return performance.now() - start;
        })
    );
