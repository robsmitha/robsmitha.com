<!-- The stop link in a briefing email, at /briefings/stop#t.{token}. Signed out: the token from the email is the only
     key, and it can only turn off its own person's briefing emails: a digest's link the digest's email, an alert's link
     alerts. Opening the page stops nothing; only the button does, so a mail scanner that opens links can't. The token
     is in the fragment, which never reaches a server log, and is taken out of the address bar once read. Declared in
     router/index.ts; not a signed-in page. -->
<template>
    <MoneyPage :title="titleText" :loading="checking">
        <div class="panel">
            <template v-if="problem === 'incomplete'">
                <p>This link isn’t complete. Open it from your email again, or turn briefing emails off on the Briefings page.</p>
            </template>
            <template v-else-if="problem === 'gone'">
                <p>This link has expired. You can turn off briefing emails on the Briefings page.</p>
            </template>
            <template v-else-if="problem === 'failed'">
                <p>That didn’t go through. Try again in a moment.</p>
                <v-btn v-if="token" color="primary" variant="flat" class="text-none align-self-start" @click="check">Try again</v-btn>
            </template>
            <template v-else-if="stopped && isAlert">
                <p>
                    Alerts are off for the address this link was sent to. Your digest isn’t changed. You can turn alerts on again on the
                    Briefings page.
                </p>
            </template>
            <template v-else-if="stopped">
                <p>
                    Briefing emails are off for the address this link was sent to. Briefings are still kept on the Briefings page,
                    where you can turn them off or have them emailed again.
                </p>
            </template>
            <template v-else>
                <p v-if="isAlert">This stops market alerts for the address this link was sent to. Your digest isn’t changed.</p>
                <p v-else>This stops the weekday market briefing email for the address this link was sent to. Briefings stay on the Briefings page.</p>
                <v-btn color="primary" variant="flat" class="text-none align-self-start" :loading="stopping" @click="stop">
                    {{ isAlert ? 'Stop alerts' : 'Stop these emails' }}
                </v-btn>
                <p class="dim">Opening this page stops nothing. Only the button does.</p>
                <p v-if="stopError" class="text-body-2 text-error" role="alert">{{ stopError }}</p>
            </template>

            <p v-if="isAlert" class="dim mt-2">Want fewer, not none? Choose which alerts, the most a day and quiet hours on the Briefings page.</p>
            <p v-else class="dim mt-2">Want fewer, not none? Choose the days, sections and thresholds on the Briefings page.</p>
            <router-link to="/markets/briefings" class="text-body-2">Open Briefings settings (sign-in needed)</router-link>
        </div>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import service from '@/services/briefings.service'

const route = useRoute()
const router = useRouter()

const token = ref<string | null>(null)
const checking = ref(true)
const stopping = ref(false)
const stopped = ref(false)
const problem = ref<'incomplete' | 'gone' | 'failed' | null>(null)
const stopError = ref<string | null>(null)
/** The link's kind: an alert's stops alerts, a digest's the digest's email */
const kind = ref<string | null>(null)
const isAlert = computed(() => kind.value === 'alert')

const titleText = computed(() => isAlert.value
  ? (stopped.value ? 'Alerts are off' : 'Stop alerts?')
  : (stopped.value ? 'Briefing emails are off' : 'Stop the weekday briefing?'))

async function check () {
  checking.value = true
  problem.value = null
  const response = await service.checkStop(token.value!)
  checking.value = false
  if (response.statusCode === 404 || response.statusCode === 400) {
    problem.value = 'gone'
    return
  }
  if (!response.success || typeof response.data?.stopped !== 'boolean') {
    problem.value = 'failed'
    return
  }
  stopped.value = response.data.stopped
  kind.value = typeof response.data.kind === 'string' ? response.data.kind : null
}

async function stop () {
  if (stopping.value) return
  stopping.value = true
  stopError.value = null
  const response = await service.stop(token.value!)
  stopping.value = false
  if (response.statusCode === 404 || response.statusCode === 400) {
    problem.value = 'gone'
    return
  }
  if (!response.success) {
    stopError.value = 'That didn’t go through. Try again in a moment.'
    return
  }
  stopped.value = true
}

onMounted(() => {
  const found = /^#t\.([A-Za-z0-9_-]{43})$/.exec(route.hash)
  if (route.hash) router.replace({ path: route.path, hash: '' })
  if (!found) {
    checking.value = false
    problem.value = 'incomplete'
    return
  }
  token.value = found[1]
  check()
})
</script>
