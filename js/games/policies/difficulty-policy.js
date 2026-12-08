/**
 * Policies untuk tingkat kesulitan game.
 *
 * Engine membaca policy ini untuk menentukan:
 * - Jumlah konflik / pilihan
 * - Apakah emotion/pressure/risk ditampilkan
 * - Jumlah soal quiz
 * - Jumlah pasangan memory
 *
 * Untuk mengubah difficulty supervisor:
 *   Cukup edit file ini — Engine tidak perlu diubah.
 */

import { DIFFICULTY } from '../constants/difficulty.js?v=16.0';

/** @type {Record<string, Object>} */
const difficultyPolicy = {
    [DIFFICULTY.BEGINNER]: {
        maxConflict:  1,
        emotion:      false,
        pressure:     false,
        risk:         false,
        quizCount:    3,
        memoryPairs:  4,
        passingScore: 50,
    },
    [DIFFICULTY.EASY]: {
        maxConflict:  1,
        emotion:      true,
        pressure:     false,
        risk:         false,
        quizCount:    4,
        memoryPairs:  5,
        passingScore: 60,
    },
    [DIFFICULTY.MEDIUM]: {
        maxConflict:  1,
        emotion:      true,
        pressure:     true,
        risk:         false,
        quizCount:    5,
        memoryPairs:  6,
        passingScore: 60,
    },
    [DIFFICULTY.HARD]: {
        maxConflict:  2,
        emotion:      true,
        pressure:     true,
        risk:         true,
        quizCount:    6,
        memoryPairs:  6,
        passingScore: 70,
    },
    [DIFFICULTY.EXPERT]: {
        maxConflict:  3,
        emotion:      true,
        pressure:     true,
        risk:         true,
        quizCount:    8,
        memoryPairs:  8,
        passingScore: 80,
    },
};

export default difficultyPolicy;
