import { Shot } from './Pic'
import { View } from 'react-native'
import { when } from './api'
import { useLoad } from './load'
import { Box, C, Icon, Page, T, type IconName } from './ui'

type Kind = 'late' | 'behaviour' | 'discipline' | 'cheating'
type Incident = { id: string; student_name: string; kind: Kind; kind_name: string; at: string; note: string; auto: boolean; by: string; exam_title: string }
const LOOK: Record<Kind, [IconName, string, string]> = {
  late: ['time-outline', '#8f4a00', '#fdf1dc'],
  behaviour: ['alert-circle-outline', C.violet, '#efeafc'],
  discipline: ['hammer-outline', C.bad, '#fde8ea'],
  cheating: ['shield-outline', C.bad, '#fde8ea'],
}

/** The learner's own behaviour record, or, for a parent, their children's. Read only: teachers add them on the platform. */
export function MyBehaviour({ parent }: { parent?: boolean }) {
  const q = useLoad<Incident[]>('incidents/')
  return <Page q={q}>{(list) => <>
    <T muted style={{ marginBottom: 14 }}>{parent ? 'Notes your school has added about your children. You are told when a new one is added.' : 'Notes your teachers have added. Your parents and the school see them too. If something looks wrong, talk to your teacher.'}</T>
    {list.length === 0 ? <Box><T>Nothing here. That is good news.</T></Box> : list.map((i) => { const [, color, bg] = LOOK[i.kind] ?? LOOK.behaviour
      return <View key={i.id} style={{ flexDirection: 'row', gap: 12, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 13, marginBottom: 10 }}>
        <Shot name={({ late: 'hourglass', behaviour: 'classroom', discipline: 'office', cheating: 'exam' } as Record<string, string>)[i.kind] ?? 'classroom'} size={50} radius={12} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>{parent && <T bold>{i.student_name}</T>}<View style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 1 }}><T small bold style={{ color }}>{i.kind_name}</T></View>{i.auto && <T small muted>by the system</T>}</View>
          {!!i.note && <T style={{ marginTop: 4 }}>{i.note}</T>}
          {!!i.exam_title && <T small muted style={{ marginTop: 2 }}>Test: {i.exam_title}</T>}
          <T small muted style={{ marginTop: 4 }}>{when(i.at)}{i.by ? `, by ${i.by}` : ''}</T>
        </View></View> })}
  </>}</Page>
}
