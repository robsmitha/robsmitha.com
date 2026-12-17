// The Topics panel on the Briefings page (docs/market-briefings-review.md, Phase 5): the person's topics and the
// ready-made ones. A topic is read from the person's words by the assistant and checked by code, or added ready-made.
// Here it can only be narrowed, started, paused, previewed, run now or deleted. A change shows at once; a failed one
// puts the topic back as it was and says why. One thing at a time: only the control tapped spins.
import { defineStore } from 'pinia'
import service, { type BriefingTopics, type PastBriefing, type Topic, type TopicChange } from '@/services/briefings.service'
import { messageOf } from '@/store/briefings'

const isTopics = (data: any): data is BriefingTopics => Array.isArray(data?.topics) && Array.isArray(data?.readyMade)
const isTopic = (data: any): data is Topic => typeof data?.id === 'number' && typeof data?.reading === 'object' && data.reading !== null

export const useBriefingTopicsStore = defineStore('briefingTopics', {
  state: () => ({
    data: null as BriefingTopics | null,
    /** A host from before topics: the panel isn't shown */
    unavailable: false,
    error: null as string | null,
    /** What's being done, so only its control spins: "read", "add:inflation", "start:3", "pause:3", "save:3:follows", "delete:3", "run:3", "preview:3" */
    working: null as string | null,
    /** Why the last change didn't go through, and the topic it was about (0 for the panel) */
    problem: null as { topic: number, text: string } | null,
    readError: null as string | null,
  }),
  actions: {
    async load () {
      const response = await service.topics()
      if (response.statusCode === 404 && !this.data) {
        this.unavailable = true
        return
      }
      if (!response.success || !isTopics(response.data)) {
        if (!this.data) this.error = messageOf(response, 'Your topics couldn’t be loaded. Try again in a moment.')
        return
      }
      this.unavailable = false
      this.error = null
      this.data = response.data
    },

    /** Puts the server's version of one topic in the list */
    put (topic: Topic) {
      if (!this.data) return
      const at = this.data.topics.findIndex(t => t.id === topic.id)
      const topics = at >= 0 ? this.data.topics.map(t => t.id === topic.id ? topic : t) : [topic, ...this.data.topics]
      this.data = { ...this.data, topics }
    },

    /** The assistant reads the words into a draft. Adding one can drop the oldest draft, so the list is loaded again. */
    async read (words: string): Promise<number | null> {
      if (this.working) return null
      this.working = 'read'
      this.readError = null
      const response = await service.readTopic(words)
      if (!response.success || !isTopic(response.data)) {
        this.working = null
        this.readError = messageOf(response, 'The topic couldn’t be read. Try again in a moment, or add a ready-made topic.')
        return null
      }
      const id = response.data.id
      this.put(response.data)
      await this.load()
      this.working = null
      return id
    },

    async addReady (key: string): Promise<number | null> {
      if (this.working) return null
      this.working = `add:${key}`
      this.problem = null
      const response = await service.addReadyTopic(key)
      if (!response.success || !isTopic(response.data)) {
        this.working = null
        this.problem = { topic: 0, text: messageOf(response, 'That topic wasn’t added. Try again in a moment.') }
        return null
      }
      const id = response.data.id
      this.put(response.data)
      await this.load()
      this.working = null
      return id
    },

    /** Narrows a topic or changes when it comes: shown at once, put back if it doesn't save */
    async save (key: string, change: TopicChange) {
      const before = this.data?.topics.find(t => t.id === change.id)
      if (this.working || !before) return false
      const { id, ...fields } = change
      this.put({ ...before, reading: { ...before.reading, ...fields } })
      this.working = `save:${id}:${key}`
      this.problem = null
      const response = await service.saveTopic(change)
      this.working = null
      if (!response.success || !isTopic(response.data)) {
        this.put(before)
        this.problem = { topic: id, text: messageOf(response, 'That wasn’t saved. Try again in a moment.') }
        return false
      }
      this.put(response.data)
      return true
    },

    /** A draft started: it runs on its day */
    async start (id: number) {
      if (this.working) return
      this.working = `start:${id}`
      this.problem = null
      const response = await service.startTopic(id)
      this.working = null
      if (!response.success || !isTopic(response.data)) {
        this.problem = { topic: id, text: messageOf(response, 'That topic wasn’t started. Try again in a moment.') }
        return
      }
      this.put(response.data)
    },

    /** Paused, or started again: the switch shows it at once */
    async pause (id: number, paused: boolean) {
      const before = this.data?.topics.find(t => t.id === id)
      if (this.working || !before) return
      this.put({ ...before, state: paused ? 'paused' : 'on', pausedReason: paused ? 'you' : null })
      this.working = `pause:${id}`
      this.problem = null
      const response = await service.pauseTopic(id, paused)
      this.working = null
      if (!response.success || !isTopic(response.data)) {
        this.put(before)
        this.problem = { topic: id, text: messageOf(response, 'That wasn’t changed. Try again in a moment.') }
        return
      }
      this.put(response.data)
    },

    async remove (id: number) {
      if (this.working) return
      this.working = `delete:${id}`
      this.problem = null
      const response = await service.deleteTopic(id)
      this.working = null
      if (!response.success || !isTopics(response.data)) {
        this.problem = { topic: id, text: messageOf(response, 'That topic wasn’t deleted. Try again in a moment.') }
        return
      }
      this.data = response.data
    },

    /** A run now, or a preview, on its own page. The page is opened, and the list loads again when the person comes back. */
    async run (id: number, preview: boolean): Promise<PastBriefing | null> {
      if (this.working) return null
      this.working = `${preview ? 'preview' : 'run'}:${id}`
      this.problem = null
      const response = await service.runTopic(id, preview)
      this.working = null
      if (!response.success || typeof response.data?.kind !== 'string') {
        this.problem = { topic: id, text: messageOf(response, 'The topic couldn’t run. Try again in a few minutes.') }
        return null
      }
      return { ...response.data, useful: response.data.useful ?? 0, notUseful: response.data.notUseful ?? 0 } as PastBriefing
    },
  },
})
