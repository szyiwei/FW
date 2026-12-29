// 天气运动面板 - Scripting 小组件
// 数据源: Open-Meteo (免费, 无需 API Key)
// 显示: 气温 / 体感 / 空气质量 AQI / PM2.5 / 运动指数 / 散步建议
import { VStack, HStack, Text, Spacer, Widget } from 'scripting'

// 苏州坐标兜底; 授权定位后自动用当前位置
const FALLBACK = { latitude: 31.295, longitude: 120.588 }

async function getLocation() {
  try {
    const loc = await Location.requestCurrent()
    if (loc && loc.latitude) return loc
  } catch (e) {}
  return FALLBACK
}

async function fetchJSON(url: string) {
  const res = await fetch(url)
  return await res.json()
}

function weatherText(code: number): string {
  if (code === 0) return '晴'
  if (code <= 2) return '多云'
  if (code === 3) return '阴'
  if (code === 45 || code === 48) return '雾'
  if (code >= 51 && code <= 57) return '毛毛雨'
  if (code >= 61 && code <= 67) return '雨'
  if (code >= 71 && code <= 77) return '雪'
  if (code >= 80 && code <= 82) return '阵雨'
  if (code >= 95) return '雷雨'
  return '未知'
}

function aqiLevel(aqi: number): string {
  if (aqi <= 50) return '优'
  if (aqi <= 100) return '良'
  if (aqi <= 150) return '轻度污染'
  if (aqi <= 200) return '中度污染'
  if (aqi <= 300) return '重度污染'
  return '严重污染'
}

// 运动指数 0-100: 综合气温舒适度、空气质量、风速、降水
function exerciseIndex(temp: number, aqi: number, wind: number, precip: number) {
  let score = 100
  // 气温: 15-25°C 最舒适
  if (temp < 15) score -= (15 - temp) * 2
  if (temp > 25) score -= (temp - 25) * 3
  // 空气质量
  if (aqi > 50) score -= (aqi - 50) * 0.35
  // 风速 km/h
  if (wind > 20) score -= (wind - 20) * 1.2
  // 降水
  if (precip > 0) score -= 25
  score = Math.max(0, Math.min(100, Math.round(score)))
  let label = '不建议户外'
  if (score >= 80) label = '非常适合'
  else if (score >= 60) label = '适合散步'
  else if (score >= 40) label = '可以散步, 注意防护'
  else if (score >= 20) label = '缩短时间'
  return { score, label }
}

async function main() {
  const loc = await getLocation()
  const lat = loc.latitude
  const lon = loc.longitude

  let temp = NaN, feels = NaN, humidity = NaN, code = -1, wind = NaN, precip = 0
  let aqi = NaN, pm25 = NaN
  let error = ''

  try {
    const [w, a] = await Promise.all([
      fetchJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,precipitation&timezone=auto`),
      fetchJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm2_5,us_aqi&timezone=auto`),
    ])
    temp = w.current.temperature_2m
    feels = w.current.apparent_temperature
    humidity = w.current.relative_humidity_2m
    code = w.current.weather_code
    wind = w.current.wind_speed_10m
    precip = w.current.precipitation
    aqi = a.current.us_aqi
    pm25 = a.current.pm2_5
  } catch (e) {
    error = '数据获取失败, 检查网络'
  }

  const ex = exerciseIndex(temp, aqi, wind, precip)
  const now = new Date()
  const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`

  function Panel() {
    if (error) {
      return (
        <VStack spacing={6}>
          <Text font="headline">天气运动面板</Text>
          <Text font="caption">{error}</Text>
        </VStack>
      )
    }
    return (
      <VStack alignment="leading" spacing={4}>
        <HStack>
          <Text font="caption" foregroundStyle="secondaryLabel">苏州 · {timeStr} 更新</Text>
          <Spacer />
          <Text font="caption" foregroundStyle="secondaryLabel">{weatherText(code)}</Text>
        </HStack>
        <HStack alignment="lastTextBaseline" spacing={6}>
          <Text font="largeTitle" fontWeight="bold">{Math.round(temp)}°</Text>
          <Text font="caption" foregroundStyle="secondaryLabel">体感 {Math.round(feels)}° · 湿度 {Math.round(humidity)}%</Text>
        </HStack>
        <HStack spacing={12}>
          <VStack alignment="leading" spacing={1}>
            <Text font="caption2" foregroundStyle="secondaryLabel">空气质量 AQI</Text>
            <Text font="headline">{Math.round(aqi)} {aqiLevel(aqi)}</Text>
            <Text font="caption2" foregroundStyle="secondaryLabel">PM2.5 {Math.round(pm25)} µg/m³</Text>
          </VStack>
          <VStack alignment="leading" spacing={1}>
            <Text font="caption2" foregroundStyle="secondaryLabel">运动指数</Text>
            <Text font="headline">{ex.score} 分</Text>
            <Text font="caption2" foregroundStyle="secondaryLabel">{ex.label}</Text>
          </VStack>
        </HStack>
        <Text font="caption2" foregroundStyle="secondaryLabel">
          {aqi > 150 ? '空气较差, 散步建议戴口罩或缩短到 10 分钟' : '晚饭后散步 20 分钟约 2300 步'}
        </Text>
      </VStack>
    )
  }

  Widget.present(<Panel />)
}

void main()
