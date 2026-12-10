// Runs one technician's messages in the order they arrive, while different
// technicians are served at the same time.
class PerPhoneQueue {
    constructor() {
        this.tails = new Map();
    }

    run(phone, task) {
        const previous = this.tails.get(phone) || Promise.resolve();
        const next = previous.then(task, task);
        const tail = next.catch(() => {});
        this.tails.set(phone, tail);
        tail.then(() => {
            if (this.tails.get(phone) === tail) this.tails.delete(phone);
        });
        return next;
    }
}

module.exports = { PerPhoneQueue };
