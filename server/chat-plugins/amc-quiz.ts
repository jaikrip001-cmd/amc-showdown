/**
 * AMC quiz "fullscreen" tab: /join view-amcquiz opens a wide panel with a big version of the
 * question that is currently blocking your move. The battle redraws it when the question changes (see
 * RoomBattle.refreshFullPage), and its clock every second.
 */
import * as QuizGate from '../quiz-gate';
import * as QuizTime from '../quiz-time';

export const pages: Chat.PageTable = {
	amcquiz(args, user) {
		this.title = 'AMC Problem';
		let battleRoomid: string | null = null;
		for (const roomid of user.inRooms) {
			const room = Rooms.get(roomid);
			const player = room?.battle?.playerTable[user.id];
			if (!player) continue;
			battleRoomid = room!.roomid;
			const quiz = player.quiz;
			if (quiz) {
				const total = quiz.total || QuizGate.QUIZ_SECONDS;
				const left = quiz.endAt ? Math.max(0, Math.ceil((quiz.endAt - Date.now()) / 1000)) : total;
				return QuizGate.renderFullPage(quiz.question, left, total, battleRoomid, quiz.note, quiz.skill,
					room!.battle!.quizBadge(player, quiz, true), QuizTime.warns(user.id, left, total));
			}
		}
		return QuizGate.renderFullPageEmpty(battleRoomid);
	},
};
