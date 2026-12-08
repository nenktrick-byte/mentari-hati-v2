/**
 * Level kesulitan game.
 *
 * @readonly
 * @enum {string}
 */
export const DIFFICULTY = Object.freeze({
    BEGINNER:   'beginner',
    EASY:       'easy',
    MEDIUM:     'medium',
    HARD:       'hard',
    EXPERT:     'expert',
});

/** Difficulty default. */
export const DEFAULT_DIFFICULTY = DIFFICULTY.MEDIUM;
