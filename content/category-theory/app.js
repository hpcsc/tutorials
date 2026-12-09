{
const DATA = {"nest":[{"id":"ok","input":{"items":[{"text":"\"ann,1250\"","kind":"value"}],"kind":"ok"},"label":"{:ok, \"ann,1250\"}","map":{"code":"Result.map(result, &Payment.parse/1)","value":{"items":[{"items":[{"text":"%Payment{customer: \"ann\", cents: 1250}","kind":"value"}],"kind":"ok"}],"kind":"ok"},"text":"{:ok, {:ok, %Payment{customer: \"ann\", cents: 1250}}}"},"bind":{"code":"Result.bind(result, &Payment.parse/1)","value":{"items":[{"text":"%Payment{customer: \"ann\", cents: 1250}","kind":"value"}],"kind":"ok"},"text":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"}},{"id":"bad","input":{"items":[{"text":"\"dan,500\"","kind":"value"}],"kind":"ok"},"label":"{:ok, \"dan,500\"}","map":{"code":"Result.map(result, &Payment.parse/1)","value":{"items":[{"text":"{:unknown_customer, \"dan\"}","kind":"error"}],"kind":"ok"},"text":"{:ok, {:error, {:unknown_customer, \"dan\"}}}"},"bind":{"code":"Result.bind(result, &Payment.parse/1)","value":{"text":"{:unknown_customer, \"dan\"}","kind":"error"},"text":"{:error, {:unknown_customer, \"dan\"}}"}},{"id":"error","input":{"text":":no_file","kind":"error"},"label":"{:error, :no_file}","map":{"code":"Result.map(result, &Payment.parse/1)","value":{"text":":no_file","kind":"error"},"text":"{:error, :no_file}"},"bind":{"code":"Result.bind(result, &Payment.parse/1)","value":{"text":":no_file","kind":"error"},"text":"{:error, :no_file}"}},{"id":"list","input":{"items":[{"text":"\"ann,1250 bob,300\"","kind":"value"},{"text":"\"cy,75\"","kind":"value"}],"kind":"list"},"label":"[\"ann,1250 bob,300\", \"cy,75\"]","map":{"code":"Enum.map(lines, &String.split/1)","value":{"items":[{"items":[{"text":"\"ann,1250\"","kind":"value"},{"text":"\"bob,300\"","kind":"value"}],"kind":"list"},{"items":[{"text":"\"cy,75\"","kind":"value"}],"kind":"list"}],"kind":"list"},"text":"[[\"ann,1250\", \"bob,300\"], [\"cy,75\"]]"},"bind":{"code":"Enum.flat_map(lines, &String.split/1)","value":{"items":[{"text":"\"ann,1250\"","kind":"value"},{"text":"\"bob,300\"","kind":"value"},{"text":"\"cy,75\"","kind":"value"}],"kind":"list"},"text":"[\"ann,1250\", \"bob,300\", \"cy,75\"]"}}],"functor":{"seconds":["add_one","square","Integer.to_string"],"containers":[{"id":"list","input":{"items":[{"text":"1","kind":"value"},{"text":"2","kind":"value"},{"text":"3","kind":"value"}],"kind":"list"},"label":"[1, 2, 3]","var":"list","stays":"3 values in the same order"},{"id":"map","input":{"kind":"map","pairs":[{"value":{"text":"1","kind":"value"},"key":"\"ann\""},{"value":{"text":"2","kind":"value"},"key":"\"bob\""}]},"label":"%{\"ann\" => 1, \"bob\" => 2}","var":"map","stays":"the same keys"},{"id":"ok","input":{"items":[{"text":"4","kind":"value"}],"kind":"ok"},"label":"{:ok, 4}","var":"result","stays":"the tag :ok"},{"id":"error","input":{"text":":not_found","kind":"error"},"label":"{:error, :not_found}","var":"result","stays":"all of it: Result.map/2 does not call the function"}],"firsts":["double","add_one"],"cases":{"error add_one Integer.to_string":{"text":"{:error, :not_found}","equal":true,"one":"Result.map(result, &add_one/1)","two":"result |> Result.map(&add_one/1) |> Result.map(&Integer.to_string/1)","fused":"Result.map(result, &(&1 |> add_one() |> Integer.to_string()))","after_f":{"text":":not_found","kind":"error"},"after_g":{"text":":not_found","kind":"error"},"after_fused":{"text":":not_found","kind":"error"}},"error add_one add_one":{"text":"{:error, :not_found}","equal":true,"one":"Result.map(result, &add_one/1)","two":"result |> Result.map(&add_one/1) |> Result.map(&add_one/1)","fused":"Result.map(result, &(&1 |> add_one() |> add_one()))","after_f":{"text":":not_found","kind":"error"},"after_g":{"text":":not_found","kind":"error"},"after_fused":{"text":":not_found","kind":"error"}},"error add_one square":{"text":"{:error, :not_found}","equal":true,"one":"Result.map(result, &add_one/1)","two":"result |> Result.map(&add_one/1) |> Result.map(&square/1)","fused":"Result.map(result, &(&1 |> add_one() |> square()))","after_f":{"text":":not_found","kind":"error"},"after_g":{"text":":not_found","kind":"error"},"after_fused":{"text":":not_found","kind":"error"}},"error double Integer.to_string":{"text":"{:error, :not_found}","equal":true,"one":"Result.map(result, &double/1)","two":"result |> Result.map(&double/1) |> Result.map(&Integer.to_string/1)","fused":"Result.map(result, &(&1 |> double() |> Integer.to_string()))","after_f":{"text":":not_found","kind":"error"},"after_g":{"text":":not_found","kind":"error"},"after_fused":{"text":":not_found","kind":"error"}},"error double add_one":{"text":"{:error, :not_found}","equal":true,"one":"Result.map(result, &double/1)","two":"result |> Result.map(&double/1) |> Result.map(&add_one/1)","fused":"Result.map(result, &(&1 |> double() |> add_one()))","after_f":{"text":":not_found","kind":"error"},"after_g":{"text":":not_found","kind":"error"},"after_fused":{"text":":not_found","kind":"error"}},"error double square":{"text":"{:error, :not_found}","equal":true,"one":"Result.map(result, &double/1)","two":"result |> Result.map(&double/1) |> Result.map(&square/1)","fused":"Result.map(result, &(&1 |> double() |> square()))","after_f":{"text":":not_found","kind":"error"},"after_g":{"text":":not_found","kind":"error"},"after_fused":{"text":":not_found","kind":"error"}},"list add_one Integer.to_string":{"text":"[\"2\", \"3\", \"4\"]","equal":true,"one":"Enum.map(list, &add_one/1)","two":"list |> Enum.map(&add_one/1) |> Enum.map(&Integer.to_string/1)","fused":"Enum.map(list, &(&1 |> add_one() |> Integer.to_string()))","after_f":{"items":[{"text":"2","kind":"value"},{"text":"3","kind":"value"},{"text":"4","kind":"value"}],"kind":"list"},"after_g":{"items":[{"text":"\"2\"","kind":"value"},{"text":"\"3\"","kind":"value"},{"text":"\"4\"","kind":"value"}],"kind":"list"},"after_fused":{"items":[{"text":"\"2\"","kind":"value"},{"text":"\"3\"","kind":"value"},{"text":"\"4\"","kind":"value"}],"kind":"list"}},"list add_one add_one":{"text":"[3, 4, 5]","equal":true,"one":"Enum.map(list, &add_one/1)","two":"list |> Enum.map(&add_one/1) |> Enum.map(&add_one/1)","fused":"Enum.map(list, &(&1 |> add_one() |> add_one()))","after_f":{"items":[{"text":"2","kind":"value"},{"text":"3","kind":"value"},{"text":"4","kind":"value"}],"kind":"list"},"after_g":{"items":[{"text":"3","kind":"value"},{"text":"4","kind":"value"},{"text":"5","kind":"value"}],"kind":"list"},"after_fused":{"items":[{"text":"3","kind":"value"},{"text":"4","kind":"value"},{"text":"5","kind":"value"}],"kind":"list"}},"list add_one square":{"text":"[4, 9, 16]","equal":true,"one":"Enum.map(list, &add_one/1)","two":"list |> Enum.map(&add_one/1) |> Enum.map(&square/1)","fused":"Enum.map(list, &(&1 |> add_one() |> square()))","after_f":{"items":[{"text":"2","kind":"value"},{"text":"3","kind":"value"},{"text":"4","kind":"value"}],"kind":"list"},"after_g":{"items":[{"text":"4","kind":"value"},{"text":"9","kind":"value"},{"text":"16","kind":"value"}],"kind":"list"},"after_fused":{"items":[{"text":"4","kind":"value"},{"text":"9","kind":"value"},{"text":"16","kind":"value"}],"kind":"list"}},"list double Integer.to_string":{"text":"[\"2\", \"4\", \"6\"]","equal":true,"one":"Enum.map(list, &double/1)","two":"list |> Enum.map(&double/1) |> Enum.map(&Integer.to_string/1)","fused":"Enum.map(list, &(&1 |> double() |> Integer.to_string()))","after_f":{"items":[{"text":"2","kind":"value"},{"text":"4","kind":"value"},{"text":"6","kind":"value"}],"kind":"list"},"after_g":{"items":[{"text":"\"2\"","kind":"value"},{"text":"\"4\"","kind":"value"},{"text":"\"6\"","kind":"value"}],"kind":"list"},"after_fused":{"items":[{"text":"\"2\"","kind":"value"},{"text":"\"4\"","kind":"value"},{"text":"\"6\"","kind":"value"}],"kind":"list"}},"list double add_one":{"text":"[3, 5, 7]","equal":true,"one":"Enum.map(list, &double/1)","two":"list |> Enum.map(&double/1) |> Enum.map(&add_one/1)","fused":"Enum.map(list, &(&1 |> double() |> add_one()))","after_f":{"items":[{"text":"2","kind":"value"},{"text":"4","kind":"value"},{"text":"6","kind":"value"}],"kind":"list"},"after_g":{"items":[{"text":"3","kind":"value"},{"text":"5","kind":"value"},{"text":"7","kind":"value"}],"kind":"list"},"after_fused":{"items":[{"text":"3","kind":"value"},{"text":"5","kind":"value"},{"text":"7","kind":"value"}],"kind":"list"}},"list double square":{"text":"[4, 16, 36]","equal":true,"one":"Enum.map(list, &double/1)","two":"list |> Enum.map(&double/1) |> Enum.map(&square/1)","fused":"Enum.map(list, &(&1 |> double() |> square()))","after_f":{"items":[{"text":"2","kind":"value"},{"text":"4","kind":"value"},{"text":"6","kind":"value"}],"kind":"list"},"after_g":{"items":[{"text":"4","kind":"value"},{"text":"16","kind":"value"},{"text":"36","kind":"value"}],"kind":"list"},"after_fused":{"items":[{"text":"4","kind":"value"},{"text":"16","kind":"value"},{"text":"36","kind":"value"}],"kind":"list"}},"map add_one Integer.to_string":{"text":"%{\"ann\" => \"2\", \"bob\" => \"3\"}","equal":true,"one":"Map.new(map, fn {key, value} -> {key, add_one(value)} end)","two":"map\n|> Map.new(fn {key, value} -> {key, add_one(value)} end)\n|> Map.new(fn {key, value} -> {key, Integer.to_string(value)} end)","fused":"Map.new(map, fn {key, value} -> {key, value |> add_one() |> Integer.to_string()} end)","after_f":{"kind":"map","pairs":[{"value":{"text":"2","kind":"value"},"key":"\"ann\""},{"value":{"text":"3","kind":"value"},"key":"\"bob\""}]},"after_g":{"kind":"map","pairs":[{"value":{"text":"\"2\"","kind":"value"},"key":"\"ann\""},{"value":{"text":"\"3\"","kind":"value"},"key":"\"bob\""}]},"after_fused":{"kind":"map","pairs":[{"value":{"text":"\"2\"","kind":"value"},"key":"\"ann\""},{"value":{"text":"\"3\"","kind":"value"},"key":"\"bob\""}]}},"map add_one add_one":{"text":"%{\"ann\" => 3, \"bob\" => 4}","equal":true,"one":"Map.new(map, fn {key, value} -> {key, add_one(value)} end)","two":"map\n|> Map.new(fn {key, value} -> {key, add_one(value)} end)\n|> Map.new(fn {key, value} -> {key, add_one(value)} end)","fused":"Map.new(map, fn {key, value} -> {key, value |> add_one() |> add_one()} end)","after_f":{"kind":"map","pairs":[{"value":{"text":"2","kind":"value"},"key":"\"ann\""},{"value":{"text":"3","kind":"value"},"key":"\"bob\""}]},"after_g":{"kind":"map","pairs":[{"value":{"text":"3","kind":"value"},"key":"\"ann\""},{"value":{"text":"4","kind":"value"},"key":"\"bob\""}]},"after_fused":{"kind":"map","pairs":[{"value":{"text":"3","kind":"value"},"key":"\"ann\""},{"value":{"text":"4","kind":"value"},"key":"\"bob\""}]}},"map add_one square":{"text":"%{\"ann\" => 4, \"bob\" => 9}","equal":true,"one":"Map.new(map, fn {key, value} -> {key, add_one(value)} end)","two":"map\n|> Map.new(fn {key, value} -> {key, add_one(value)} end)\n|> Map.new(fn {key, value} -> {key, square(value)} end)","fused":"Map.new(map, fn {key, value} -> {key, value |> add_one() |> square()} end)","after_f":{"kind":"map","pairs":[{"value":{"text":"2","kind":"value"},"key":"\"ann\""},{"value":{"text":"3","kind":"value"},"key":"\"bob\""}]},"after_g":{"kind":"map","pairs":[{"value":{"text":"4","kind":"value"},"key":"\"ann\""},{"value":{"text":"9","kind":"value"},"key":"\"bob\""}]},"after_fused":{"kind":"map","pairs":[{"value":{"text":"4","kind":"value"},"key":"\"ann\""},{"value":{"text":"9","kind":"value"},"key":"\"bob\""}]}},"map double Integer.to_string":{"text":"%{\"ann\" => \"2\", \"bob\" => \"4\"}","equal":true,"one":"Map.new(map, fn {key, value} -> {key, double(value)} end)","two":"map\n|> Map.new(fn {key, value} -> {key, double(value)} end)\n|> Map.new(fn {key, value} -> {key, Integer.to_string(value)} end)","fused":"Map.new(map, fn {key, value} -> {key, value |> double() |> Integer.to_string()} end)","after_f":{"kind":"map","pairs":[{"value":{"text":"2","kind":"value"},"key":"\"ann\""},{"value":{"text":"4","kind":"value"},"key":"\"bob\""}]},"after_g":{"kind":"map","pairs":[{"value":{"text":"\"2\"","kind":"value"},"key":"\"ann\""},{"value":{"text":"\"4\"","kind":"value"},"key":"\"bob\""}]},"after_fused":{"kind":"map","pairs":[{"value":{"text":"\"2\"","kind":"value"},"key":"\"ann\""},{"value":{"text":"\"4\"","kind":"value"},"key":"\"bob\""}]}},"map double add_one":{"text":"%{\"ann\" => 3, \"bob\" => 5}","equal":true,"one":"Map.new(map, fn {key, value} -> {key, double(value)} end)","two":"map\n|> Map.new(fn {key, value} -> {key, double(value)} end)\n|> Map.new(fn {key, value} -> {key, add_one(value)} end)","fused":"Map.new(map, fn {key, value} -> {key, value |> double() |> add_one()} end)","after_f":{"kind":"map","pairs":[{"value":{"text":"2","kind":"value"},"key":"\"ann\""},{"value":{"text":"4","kind":"value"},"key":"\"bob\""}]},"after_g":{"kind":"map","pairs":[{"value":{"text":"3","kind":"value"},"key":"\"ann\""},{"value":{"text":"5","kind":"value"},"key":"\"bob\""}]},"after_fused":{"kind":"map","pairs":[{"value":{"text":"3","kind":"value"},"key":"\"ann\""},{"value":{"text":"5","kind":"value"},"key":"\"bob\""}]}},"map double square":{"text":"%{\"ann\" => 4, \"bob\" => 16}","equal":true,"one":"Map.new(map, fn {key, value} -> {key, double(value)} end)","two":"map\n|> Map.new(fn {key, value} -> {key, double(value)} end)\n|> Map.new(fn {key, value} -> {key, square(value)} end)","fused":"Map.new(map, fn {key, value} -> {key, value |> double() |> square()} end)","after_f":{"kind":"map","pairs":[{"value":{"text":"2","kind":"value"},"key":"\"ann\""},{"value":{"text":"4","kind":"value"},"key":"\"bob\""}]},"after_g":{"kind":"map","pairs":[{"value":{"text":"4","kind":"value"},"key":"\"ann\""},{"value":{"text":"16","kind":"value"},"key":"\"bob\""}]},"after_fused":{"kind":"map","pairs":[{"value":{"text":"4","kind":"value"},"key":"\"ann\""},{"value":{"text":"16","kind":"value"},"key":"\"bob\""}]}},"ok add_one Integer.to_string":{"text":"{:ok, \"5\"}","equal":true,"one":"Result.map(result, &add_one/1)","two":"result |> Result.map(&add_one/1) |> Result.map(&Integer.to_string/1)","fused":"Result.map(result, &(&1 |> add_one() |> Integer.to_string()))","after_f":{"items":[{"text":"5","kind":"value"}],"kind":"ok"},"after_g":{"items":[{"text":"\"5\"","kind":"value"}],"kind":"ok"},"after_fused":{"items":[{"text":"\"5\"","kind":"value"}],"kind":"ok"}},"ok add_one add_one":{"text":"{:ok, 6}","equal":true,"one":"Result.map(result, &add_one/1)","two":"result |> Result.map(&add_one/1) |> Result.map(&add_one/1)","fused":"Result.map(result, &(&1 |> add_one() |> add_one()))","after_f":{"items":[{"text":"5","kind":"value"}],"kind":"ok"},"after_g":{"items":[{"text":"6","kind":"value"}],"kind":"ok"},"after_fused":{"items":[{"text":"6","kind":"value"}],"kind":"ok"}},"ok add_one square":{"text":"{:ok, 25}","equal":true,"one":"Result.map(result, &add_one/1)","two":"result |> Result.map(&add_one/1) |> Result.map(&square/1)","fused":"Result.map(result, &(&1 |> add_one() |> square()))","after_f":{"items":[{"text":"5","kind":"value"}],"kind":"ok"},"after_g":{"items":[{"text":"25","kind":"value"}],"kind":"ok"},"after_fused":{"items":[{"text":"25","kind":"value"}],"kind":"ok"}},"ok double Integer.to_string":{"text":"{:ok, \"8\"}","equal":true,"one":"Result.map(result, &double/1)","two":"result |> Result.map(&double/1) |> Result.map(&Integer.to_string/1)","fused":"Result.map(result, &(&1 |> double() |> Integer.to_string()))","after_f":{"items":[{"text":"8","kind":"value"}],"kind":"ok"},"after_g":{"items":[{"text":"\"8\"","kind":"value"}],"kind":"ok"},"after_fused":{"items":[{"text":"\"8\"","kind":"value"}],"kind":"ok"}},"ok double add_one":{"text":"{:ok, 9}","equal":true,"one":"Result.map(result, &double/1)","two":"result |> Result.map(&double/1) |> Result.map(&add_one/1)","fused":"Result.map(result, &(&1 |> double() |> add_one()))","after_f":{"items":[{"text":"8","kind":"value"}],"kind":"ok"},"after_g":{"items":[{"text":"9","kind":"value"}],"kind":"ok"},"after_fused":{"items":[{"text":"9","kind":"value"}],"kind":"ok"}},"ok double square":{"text":"{:ok, 64}","equal":true,"one":"Result.map(result, &double/1)","two":"result |> Result.map(&double/1) |> Result.map(&square/1)","fused":"Result.map(result, &(&1 |> double() |> square()))","after_f":{"items":[{"text":"8","kind":"value"}],"kind":"ok"},"after_g":{"items":[{"text":"64","kind":"value"}],"kind":"ok"},"after_fused":{"items":[{"text":"64","kind":"value"}],"kind":"ok"}}}},"order":[{"calls":[{"call":"double(1)","element":1,"fun":"double"},{"call":"double(2)","element":2,"fun":"double"},{"call":"double(3)","element":3,"fun":"double"},{"call":"add_one(2)","element":1,"fun":"add_one"},{"call":"add_one(4)","element":2,"fun":"add_one"},{"call":"add_one(6)","element":3,"fun":"add_one"}],"code":"[1, 2, 3] |> Enum.map(&Trace.double/1) |> Enum.map(&Trace.add_one/1)","id":"enum","label":"Enum.map |> Enum.map","result":"[3, 5, 7]","between":"[2, 4, 6]"},{"calls":[{"call":"double(1)","element":1,"fun":"double"},{"call":"add_one(2)","element":1,"fun":"add_one"},{"call":"double(2)","element":2,"fun":"double"},{"call":"add_one(4)","element":2,"fun":"add_one"},{"call":"double(3)","element":3,"fun":"double"},{"call":"add_one(6)","element":3,"fun":"add_one"}],"code":"[1, 2, 3]\n|> Stream.map(&Trace.double/1)\n|> Stream.map(&Trace.add_one/1)\n|> Enum.to_list()","id":"stream","label":"Stream.map |> Stream.map","result":"[3, 5, 7]","between":null},{"calls":[{"call":"double(1)","element":1,"fun":"double"},{"call":"add_one(2)","element":1,"fun":"add_one"},{"call":"double(2)","element":2,"fun":"double"},{"call":"add_one(4)","element":2,"fun":"add_one"},{"call":"double(3)","element":3,"fun":"double"},{"call":"add_one(6)","element":3,"fun":"add_one"}],"code":"Enum.map([1, 2, 3], &(&1 |> Trace.double() |> Trace.add_one()))","id":"fused","label":"One Enum.map","result":"[3, 5, 7]","between":null}],"monoid":[{"id":"sum","label":"+ and 0","empty":"0","monoid":true,"groupings":[{"code":"values = [3, 1, 4, 1, 5, 9]\nEnum.reduce(values, 0, fn value, acc -> acc + value end)","id":"reduce","tree":{"c":[{"c":[{"c":[{"c":[{"c":[{"c":[{"v":"0","k":"empty"},{"v":"3","k":"leaf"}],"v":"3","k":"node"},{"v":"1","k":"leaf"}],"v":"4","k":"node"},{"v":"4","k":"leaf"}],"v":"8","k":"node"},{"v":"1","k":"leaf"}],"v":"9","k":"node"},{"v":"5","k":"leaf"}],"v":"14","k":"node"},{"v":"9","k":"leaf"}],"v":"23","k":"node"},"result":"23","combined":"23"},{"code":"values = [3, 1, 4, 1, 5, 9]\nList.foldr(values, 0, fn value, acc -> value + acc end)","id":"foldr","tree":{"c":[{"v":"3","k":"leaf"},{"c":[{"v":"1","k":"leaf"},{"c":[{"v":"4","k":"leaf"},{"c":[{"v":"1","k":"leaf"},{"c":[{"v":"5","k":"leaf"},{"c":[{"v":"9","k":"leaf"},{"v":"0","k":"empty"}],"v":"9","k":"node"}],"v":"14","k":"node"}],"v":"15","k":"node"}],"v":"19","k":"node"}],"v":"20","k":"node"}],"v":"23","k":"node"},"result":"23","combined":"23"},{"code":"values = [3, 1, 4, 1, 5, 9]\nvalues\n|> Enum.chunk_every(2)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, 0, fn value, acc -> acc + value end)\nend)\n|> Enum.reduce(0, fn part, acc -> acc + part end)","id":"chunks of 2","tree":{"c":[{"c":[{"c":[{"v":"0","k":"empty"},{"c":[{"c":[{"v":"0","k":"empty"},{"v":"3","k":"leaf"}],"v":"3","k":"node"},{"v":"1","k":"leaf"}],"v":"4","k":"node"}],"v":"4","k":"node"},{"c":[{"c":[{"v":"0","k":"empty"},{"v":"4","k":"leaf"}],"v":"4","k":"node"},{"v":"1","k":"leaf"}],"v":"5","k":"node"}],"v":"9","k":"node"},{"c":[{"c":[{"v":"0","k":"empty"},{"v":"5","k":"leaf"}],"v":"5","k":"node"},{"v":"9","k":"leaf"}],"v":"14","k":"node"}],"v":"23","k":"node"},"result":"23","combined":"23"},{"code":"values = [3, 1, 4, 1, 5, 9]\nvalues\n|> Enum.chunk_every(4)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, 0, fn value, acc -> acc + value end)\nend)\n|> Enum.reduce(0, fn part, acc -> acc + part end)","id":"chunks of 4","tree":{"c":[{"c":[{"v":"0","k":"empty"},{"c":[{"c":[{"c":[{"c":[{"v":"0","k":"empty"},{"v":"3","k":"leaf"}],"v":"3","k":"node"},{"v":"1","k":"leaf"}],"v":"4","k":"node"},{"v":"4","k":"leaf"}],"v":"8","k":"node"},{"v":"1","k":"leaf"}],"v":"9","k":"node"}],"v":"9","k":"node"},{"c":[{"c":[{"v":"0","k":"empty"},{"v":"5","k":"leaf"}],"v":"5","k":"node"},{"v":"9","k":"leaf"}],"v":"14","k":"node"}],"v":"23","k":"node"},"result":"23","combined":"23"}]},{"id":"concat","label":"<> and \"\"","empty":"\"\"","monoid":true,"groupings":[{"code":"values = [\"a\", \"b\", \"c\", \"d\", \"e\", \"f\"]\nEnum.reduce(values, \"\", fn value, acc -> acc <> value end)","id":"reduce","tree":{"c":[{"c":[{"c":[{"c":[{"c":[{"c":[{"v":"\"\"","k":"empty"},{"v":"\"a\"","k":"leaf"}],"v":"\"a\"","k":"node"},{"v":"\"b\"","k":"leaf"}],"v":"\"ab\"","k":"node"},{"v":"\"c\"","k":"leaf"}],"v":"\"abc\"","k":"node"},{"v":"\"d\"","k":"leaf"}],"v":"\"abcd\"","k":"node"},{"v":"\"e\"","k":"leaf"}],"v":"\"abcde\"","k":"node"},{"v":"\"f\"","k":"leaf"}],"v":"\"abcdef\"","k":"node"},"result":"\"abcdef\"","combined":"\"abcdef\""},{"code":"values = [\"a\", \"b\", \"c\", \"d\", \"e\", \"f\"]\nList.foldr(values, \"\", fn value, acc -> value <> acc end)","id":"foldr","tree":{"c":[{"v":"\"a\"","k":"leaf"},{"c":[{"v":"\"b\"","k":"leaf"},{"c":[{"v":"\"c\"","k":"leaf"},{"c":[{"v":"\"d\"","k":"leaf"},{"c":[{"v":"\"e\"","k":"leaf"},{"c":[{"v":"\"f\"","k":"leaf"},{"v":"\"\"","k":"empty"}],"v":"\"f\"","k":"node"}],"v":"\"ef\"","k":"node"}],"v":"\"def\"","k":"node"}],"v":"\"cdef\"","k":"node"}],"v":"\"bcdef\"","k":"node"}],"v":"\"abcdef\"","k":"node"},"result":"\"abcdef\"","combined":"\"abcdef\""},{"code":"values = [\"a\", \"b\", \"c\", \"d\", \"e\", \"f\"]\nvalues\n|> Enum.chunk_every(2)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, \"\", fn value, acc -> acc <> value end)\nend)\n|> Enum.reduce(\"\", fn part, acc -> acc <> part end)","id":"chunks of 2","tree":{"c":[{"c":[{"c":[{"v":"\"\"","k":"empty"},{"c":[{"c":[{"v":"\"\"","k":"empty"},{"v":"\"a\"","k":"leaf"}],"v":"\"a\"","k":"node"},{"v":"\"b\"","k":"leaf"}],"v":"\"ab\"","k":"node"}],"v":"\"ab\"","k":"node"},{"c":[{"c":[{"v":"\"\"","k":"empty"},{"v":"\"c\"","k":"leaf"}],"v":"\"c\"","k":"node"},{"v":"\"d\"","k":"leaf"}],"v":"\"cd\"","k":"node"}],"v":"\"abcd\"","k":"node"},{"c":[{"c":[{"v":"\"\"","k":"empty"},{"v":"\"e\"","k":"leaf"}],"v":"\"e\"","k":"node"},{"v":"\"f\"","k":"leaf"}],"v":"\"ef\"","k":"node"}],"v":"\"abcdef\"","k":"node"},"result":"\"abcdef\"","combined":"\"abcdef\""},{"code":"values = [\"a\", \"b\", \"c\", \"d\", \"e\", \"f\"]\nvalues\n|> Enum.chunk_every(4)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, \"\", fn value, acc -> acc <> value end)\nend)\n|> Enum.reduce(\"\", fn part, acc -> acc <> part end)","id":"chunks of 4","tree":{"c":[{"c":[{"v":"\"\"","k":"empty"},{"c":[{"c":[{"c":[{"c":[{"v":"\"\"","k":"empty"},{"v":"\"a\"","k":"leaf"}],"v":"\"a\"","k":"node"},{"v":"\"b\"","k":"leaf"}],"v":"\"ab\"","k":"node"},{"v":"\"c\"","k":"leaf"}],"v":"\"abc\"","k":"node"},{"v":"\"d\"","k":"leaf"}],"v":"\"abcd\"","k":"node"}],"v":"\"abcd\"","k":"node"},{"c":[{"c":[{"v":"\"\"","k":"empty"},{"v":"\"e\"","k":"leaf"}],"v":"\"e\"","k":"node"},{"v":"\"f\"","k":"leaf"}],"v":"\"ef\"","k":"node"}],"v":"\"abcdef\"","k":"node"},"result":"\"abcdef\"","combined":"\"abcdef\""}]},{"id":"totals","label":"Totals.combine/2 and %{}","empty":"%{}","monoid":true,"groupings":[{"code":"values = [%{ann: 5}, %{bob: 2}, %{ann: 3}, %{cy: 1}, %{bob: 1}, %{ann: 2}]\nEnum.reduce(values, Totals.empty(), fn value, acc -> Totals.combine(acc, value) end)","id":"reduce","tree":{"c":[{"c":[{"c":[{"c":[{"c":[{"c":[{"v":"%{}","k":"empty"},{"v":"%{ann: 5}","k":"leaf"}],"v":"%{ann: 5}","k":"node"},{"v":"%{bob: 2}","k":"leaf"}],"v":"%{ann: 5, bob: 2}","k":"node"},{"v":"%{ann: 3}","k":"leaf"}],"v":"%{ann: 8, bob: 2}","k":"node"},{"v":"%{cy: 1}","k":"leaf"}],"v":"%{ann: 8, bob: 2, cy: 1}","k":"node"},{"v":"%{bob: 1}","k":"leaf"}],"v":"%{ann: 8, bob: 3, cy: 1}","k":"node"},{"v":"%{ann: 2}","k":"leaf"}],"v":"%{ann: 10, bob: 3, cy: 1}","k":"node"},"result":"%{ann: 10, bob: 3, cy: 1}","combined":"%{ann: 10, bob: 3, cy: 1}"},{"code":"values = [%{ann: 5}, %{bob: 2}, %{ann: 3}, %{cy: 1}, %{bob: 1}, %{ann: 2}]\nList.foldr(values, Totals.empty(), fn value, acc -> Totals.combine(value, acc) end)","id":"foldr","tree":{"c":[{"v":"%{ann: 5}","k":"leaf"},{"c":[{"v":"%{bob: 2}","k":"leaf"},{"c":[{"v":"%{ann: 3}","k":"leaf"},{"c":[{"v":"%{cy: 1}","k":"leaf"},{"c":[{"v":"%{bob: 1}","k":"leaf"},{"c":[{"v":"%{ann: 2}","k":"leaf"},{"v":"%{}","k":"empty"}],"v":"%{ann: 2}","k":"node"}],"v":"%{ann: 2, bob: 1}","k":"node"}],"v":"%{ann: 2, bob: 1, cy: 1}","k":"node"}],"v":"%{ann: 5, bob: 1, cy: 1}","k":"node"}],"v":"%{ann: 5, bob: 3, cy: 1}","k":"node"}],"v":"%{ann: 10, bob: 3, cy: 1}","k":"node"},"result":"%{ann: 10, bob: 3, cy: 1}","combined":"%{ann: 10, bob: 3, cy: 1}"},{"code":"values = [%{ann: 5}, %{bob: 2}, %{ann: 3}, %{cy: 1}, %{bob: 1}, %{ann: 2}]\nvalues\n|> Enum.chunk_every(2)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, Totals.empty(), fn value, acc -> Totals.combine(acc, value) end)\nend)\n|> Enum.reduce(Totals.empty(), fn part, acc -> Totals.combine(acc, part) end)","id":"chunks of 2","tree":{"c":[{"c":[{"c":[{"v":"%{}","k":"empty"},{"c":[{"c":[{"v":"%{}","k":"empty"},{"v":"%{ann: 5}","k":"leaf"}],"v":"%{ann: 5}","k":"node"},{"v":"%{bob: 2}","k":"leaf"}],"v":"%{ann: 5, bob: 2}","k":"node"}],"v":"%{ann: 5, bob: 2}","k":"node"},{"c":[{"c":[{"v":"%{}","k":"empty"},{"v":"%{ann: 3}","k":"leaf"}],"v":"%{ann: 3}","k":"node"},{"v":"%{cy: 1}","k":"leaf"}],"v":"%{ann: 3, cy: 1}","k":"node"}],"v":"%{ann: 8, bob: 2, cy: 1}","k":"node"},{"c":[{"c":[{"v":"%{}","k":"empty"},{"v":"%{bob: 1}","k":"leaf"}],"v":"%{bob: 1}","k":"node"},{"v":"%{ann: 2}","k":"leaf"}],"v":"%{ann: 2, bob: 1}","k":"node"}],"v":"%{ann: 10, bob: 3, cy: 1}","k":"node"},"result":"%{ann: 10, bob: 3, cy: 1}","combined":"%{ann: 10, bob: 3, cy: 1}"},{"code":"values = [%{ann: 5}, %{bob: 2}, %{ann: 3}, %{cy: 1}, %{bob: 1}, %{ann: 2}]\nvalues\n|> Enum.chunk_every(4)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, Totals.empty(), fn value, acc -> Totals.combine(acc, value) end)\nend)\n|> Enum.reduce(Totals.empty(), fn part, acc -> Totals.combine(acc, part) end)","id":"chunks of 4","tree":{"c":[{"c":[{"v":"%{}","k":"empty"},{"c":[{"c":[{"c":[{"c":[{"v":"%{}","k":"empty"},{"v":"%{ann: 5}","k":"leaf"}],"v":"%{ann: 5}","k":"node"},{"v":"%{bob: 2}","k":"leaf"}],"v":"%{ann: 5, bob: 2}","k":"node"},{"v":"%{ann: 3}","k":"leaf"}],"v":"%{ann: 8, bob: 2}","k":"node"},{"v":"%{cy: 1}","k":"leaf"}],"v":"%{ann: 8, bob: 2, cy: 1}","k":"node"}],"v":"%{ann: 8, bob: 2, cy: 1}","k":"node"},{"c":[{"c":[{"v":"%{}","k":"empty"},{"v":"%{bob: 1}","k":"leaf"}],"v":"%{bob: 1}","k":"node"},{"v":"%{ann: 2}","k":"leaf"}],"v":"%{ann: 2, bob: 1}","k":"node"}],"v":"%{ann: 10, bob: 3, cy: 1}","k":"node"},"result":"%{ann: 10, bob: 3, cy: 1}","combined":"%{ann: 10, bob: 3, cy: 1}"}]},{"id":"mean","label":"Mean.combine/2 and {0, 0}","empty":"{0, 0}","monoid":true,"groupings":[{"code":"values = Enum.map([3, 1, 4, 1, 5, 9], &Mean.from/1)\nEnum.reduce(values, Mean.empty(), fn value, acc -> Mean.combine(acc, value) end)\n|> Mean.value()","id":"reduce","tree":{"c":[{"c":[{"c":[{"c":[{"c":[{"c":[{"v":"{0, 0}","k":"empty"},{"v":"{3, 1}","k":"leaf"}],"v":"{3, 1}","k":"node"},{"v":"{1, 1}","k":"leaf"}],"v":"{4, 2}","k":"node"},{"v":"{4, 1}","k":"leaf"}],"v":"{8, 3}","k":"node"},{"v":"{1, 1}","k":"leaf"}],"v":"{9, 4}","k":"node"},{"v":"{5, 1}","k":"leaf"}],"v":"{14, 5}","k":"node"},{"v":"{9, 1}","k":"leaf"}],"v":"{23, 6}","k":"node"},"result":"3.8333333333333335","combined":"{23, 6}"},{"code":"values = Enum.map([3, 1, 4, 1, 5, 9], &Mean.from/1)\nList.foldr(values, Mean.empty(), fn value, acc -> Mean.combine(value, acc) end)\n|> Mean.value()","id":"foldr","tree":{"c":[{"v":"{3, 1}","k":"leaf"},{"c":[{"v":"{1, 1}","k":"leaf"},{"c":[{"v":"{4, 1}","k":"leaf"},{"c":[{"v":"{1, 1}","k":"leaf"},{"c":[{"v":"{5, 1}","k":"leaf"},{"c":[{"v":"{9, 1}","k":"leaf"},{"v":"{0, 0}","k":"empty"}],"v":"{9, 1}","k":"node"}],"v":"{14, 2}","k":"node"}],"v":"{15, 3}","k":"node"}],"v":"{19, 4}","k":"node"}],"v":"{20, 5}","k":"node"}],"v":"{23, 6}","k":"node"},"result":"3.8333333333333335","combined":"{23, 6}"},{"code":"values = Enum.map([3, 1, 4, 1, 5, 9], &Mean.from/1)\nvalues\n|> Enum.chunk_every(2)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, Mean.empty(), fn value, acc -> Mean.combine(acc, value) end)\nend)\n|> Enum.reduce(Mean.empty(), fn part, acc -> Mean.combine(acc, part) end)\n|> Mean.value()","id":"chunks of 2","tree":{"c":[{"c":[{"c":[{"v":"{0, 0}","k":"empty"},{"c":[{"c":[{"v":"{0, 0}","k":"empty"},{"v":"{3, 1}","k":"leaf"}],"v":"{3, 1}","k":"node"},{"v":"{1, 1}","k":"leaf"}],"v":"{4, 2}","k":"node"}],"v":"{4, 2}","k":"node"},{"c":[{"c":[{"v":"{0, 0}","k":"empty"},{"v":"{4, 1}","k":"leaf"}],"v":"{4, 1}","k":"node"},{"v":"{1, 1}","k":"leaf"}],"v":"{5, 2}","k":"node"}],"v":"{9, 4}","k":"node"},{"c":[{"c":[{"v":"{0, 0}","k":"empty"},{"v":"{5, 1}","k":"leaf"}],"v":"{5, 1}","k":"node"},{"v":"{9, 1}","k":"leaf"}],"v":"{14, 2}","k":"node"}],"v":"{23, 6}","k":"node"},"result":"3.8333333333333335","combined":"{23, 6}"},{"code":"values = Enum.map([3, 1, 4, 1, 5, 9], &Mean.from/1)\nvalues\n|> Enum.chunk_every(4)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, Mean.empty(), fn value, acc -> Mean.combine(acc, value) end)\nend)\n|> Enum.reduce(Mean.empty(), fn part, acc -> Mean.combine(acc, part) end)\n|> Mean.value()","id":"chunks of 4","tree":{"c":[{"c":[{"v":"{0, 0}","k":"empty"},{"c":[{"c":[{"c":[{"c":[{"v":"{0, 0}","k":"empty"},{"v":"{3, 1}","k":"leaf"}],"v":"{3, 1}","k":"node"},{"v":"{1, 1}","k":"leaf"}],"v":"{4, 2}","k":"node"},{"v":"{4, 1}","k":"leaf"}],"v":"{8, 3}","k":"node"},{"v":"{1, 1}","k":"leaf"}],"v":"{9, 4}","k":"node"}],"v":"{9, 4}","k":"node"},{"c":[{"c":[{"v":"{0, 0}","k":"empty"},{"v":"{5, 1}","k":"leaf"}],"v":"{5, 1}","k":"node"},{"v":"{9, 1}","k":"leaf"}],"v":"{14, 2}","k":"node"}],"v":"{23, 6}","k":"node"},"result":"3.8333333333333335","combined":"{23, 6}"}]},{"id":"subtract","label":"- and 0","empty":"0","monoid":false,"groupings":[{"code":"values = [3, 1, 4, 1, 5, 9]\nEnum.reduce(values, 0, fn value, acc -> acc - value end)","id":"reduce","tree":{"c":[{"c":[{"c":[{"c":[{"c":[{"c":[{"v":"0","k":"empty"},{"v":"3","k":"leaf"}],"v":"-3","k":"node"},{"v":"1","k":"leaf"}],"v":"-4","k":"node"},{"v":"4","k":"leaf"}],"v":"-8","k":"node"},{"v":"1","k":"leaf"}],"v":"-9","k":"node"},{"v":"5","k":"leaf"}],"v":"-14","k":"node"},{"v":"9","k":"leaf"}],"v":"-23","k":"node"},"result":"-23","combined":"-23"},{"code":"values = [3, 1, 4, 1, 5, 9]\nList.foldr(values, 0, fn value, acc -> value - acc end)","id":"foldr","tree":{"c":[{"v":"3","k":"leaf"},{"c":[{"v":"1","k":"leaf"},{"c":[{"v":"4","k":"leaf"},{"c":[{"v":"1","k":"leaf"},{"c":[{"v":"5","k":"leaf"},{"c":[{"v":"9","k":"leaf"},{"v":"0","k":"empty"}],"v":"9","k":"node"}],"v":"-4","k":"node"}],"v":"5","k":"node"}],"v":"-1","k":"node"}],"v":"2","k":"node"}],"v":"1","k":"node"},"result":"1","combined":"1"},{"code":"values = [3, 1, 4, 1, 5, 9]\nvalues\n|> Enum.chunk_every(2)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, 0, fn value, acc -> acc - value end)\nend)\n|> Enum.reduce(0, fn part, acc -> acc - part end)","id":"chunks of 2","tree":{"c":[{"c":[{"c":[{"v":"0","k":"empty"},{"c":[{"c":[{"v":"0","k":"empty"},{"v":"3","k":"leaf"}],"v":"-3","k":"node"},{"v":"1","k":"leaf"}],"v":"-4","k":"node"}],"v":"4","k":"node"},{"c":[{"c":[{"v":"0","k":"empty"},{"v":"4","k":"leaf"}],"v":"-4","k":"node"},{"v":"1","k":"leaf"}],"v":"-5","k":"node"}],"v":"9","k":"node"},{"c":[{"c":[{"v":"0","k":"empty"},{"v":"5","k":"leaf"}],"v":"-5","k":"node"},{"v":"9","k":"leaf"}],"v":"-14","k":"node"}],"v":"23","k":"node"},"result":"23","combined":"23"},{"code":"values = [3, 1, 4, 1, 5, 9]\nvalues\n|> Enum.chunk_every(4)\n|> Enum.map(fn chunk ->\n  Enum.reduce(chunk, 0, fn value, acc -> acc - value end)\nend)\n|> Enum.reduce(0, fn part, acc -> acc - part end)","id":"chunks of 4","tree":{"c":[{"c":[{"v":"0","k":"empty"},{"c":[{"c":[{"c":[{"c":[{"v":"0","k":"empty"},{"v":"3","k":"leaf"}],"v":"-3","k":"node"},{"v":"1","k":"leaf"}],"v":"-4","k":"node"},{"v":"4","k":"leaf"}],"v":"-8","k":"node"},{"v":"1","k":"leaf"}],"v":"-9","k":"node"}],"v":"9","k":"node"},{"c":[{"c":[{"v":"0","k":"empty"},{"v":"5","k":"leaf"}],"v":"-5","k":"node"},{"v":"9","k":"leaf"}],"v":"-14","k":"node"}],"v":"23","k":"node"},"result":"23","combined":"23"}]}],"monad":{"forms":{"check":"def check(line) do\n  case Payment.split(line) do\n    {:ok, {name, amount}} ->\n      [Payment.customer(name), Payment.cents(amount)]\n      |> Result.collect()\n      |> Result.map(fn [customer, cents] -> %Payment{customer: customer, cents: cents} end)\n\n    {:error, reason} ->\n      {:error, [reason]}\n  end\nend","bind":"def bind_pipe(line) do\n  line\n  |> Payment.split()\n  |> Result.bind(fn {name, amount} ->\n    name\n    |> Payment.customer()\n    |> Result.bind(fn customer ->\n      amount\n      |> Payment.cents()\n      |> Result.map(fn cents -> %Payment{customer: customer, cents: cents} end)\n    end)\n  end)\nend","with":"def parse(line) do\n  with {:ok, {name, amount}} <- split(line),\n       {:ok, customer} <- customer(name),\n       {:ok, cents} <- cents(amount) do\n    {:ok, %Payment{customer: customer, cents: cents}}\n  end\nend","case":"def nested_case(line) do\n  case Payment.split(line) do\n    {:ok, {name, amount}} ->\n      case Payment.customer(name) do\n        {:ok, customer} ->\n          case Payment.cents(amount) do\n            {:ok, cents} -> {:ok, %Payment{customer: customer, cents: cents}}\n            {:error, reason} -> {:error, reason}\n          end\n\n        {:error, reason} ->\n          {:error, reason}\n      end\n\n    {:error, reason} ->\n      {:error, reason}\n  end\nend"},"inputs":[{"line":"ann,1250","check":{"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}","steps":[{"input":"\"ann,1250\"","name":"split","output":"{:ok, {\"ann\", \"1250\"}}","status":"ok"},{"input":"\"ann\"","name":"customer","output":"{:ok, \"ann\"}","status":"ok"},{"input":"\"1250\"","name":"cents","output":"{:ok, 1250}","status":"ok"},{"input":null,"name":"build","output":"{:ok, %Payment{customer: \"ann\", cents: 1250}}","status":"ok"}]},"forms":{"bind":"{:ok, %Payment{customer: \"ann\", cents: 1250}}","with":"{:ok, %Payment{customer: \"ann\", cents: 1250}}","case":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}","steps":[{"input":"\"ann,1250\"","name":"split","output":"{:ok, {\"ann\", \"1250\"}}","status":"ok"},{"input":"\"ann\"","name":"customer","output":"{:ok, \"ann\"}","status":"ok"},{"input":"\"1250\"","name":"cents","output":"{:ok, 1250}","status":"ok"},{"input":null,"name":"build","output":"{:ok, %Payment{customer: \"ann\", cents: 1250}}","status":"ok"}]},{"line":"ann,12.50","check":{"result":"{:error, [bad_cents: \"12.50\"]}","steps":[{"input":"\"ann,12.50\"","name":"split","output":"{:ok, {\"ann\", \"12.50\"}}","status":"ok"},{"input":"\"ann\"","name":"customer","output":"{:ok, \"ann\"}","status":"ok"},{"input":"\"12.50\"","name":"cents","output":"{:error, {:bad_cents, \"12.50\"}}","status":"error"},{"input":null,"name":"build","output":null,"status":"skipped"}]},"forms":{"bind":"{:error, {:bad_cents, \"12.50\"}}","with":"{:error, {:bad_cents, \"12.50\"}}","case":"{:error, {:bad_cents, \"12.50\"}}"},"result":"{:error, {:bad_cents, \"12.50\"}}","steps":[{"input":"\"ann,12.50\"","name":"split","output":"{:ok, {\"ann\", \"12.50\"}}","status":"ok"},{"input":"\"ann\"","name":"customer","output":"{:ok, \"ann\"}","status":"ok"},{"input":"\"12.50\"","name":"cents","output":"{:error, {:bad_cents, \"12.50\"}}","status":"error"},{"input":null,"name":"build","output":null,"status":"skipped"}]},{"line":"dan,500","check":{"result":"{:error, [unknown_customer: \"dan\"]}","steps":[{"input":"\"dan,500\"","name":"split","output":"{:ok, {\"dan\", \"500\"}}","status":"ok"},{"input":"\"dan\"","name":"customer","output":"{:error, {:unknown_customer, \"dan\"}}","status":"error"},{"input":"\"500\"","name":"cents","output":"{:ok, 500}","status":"ok"},{"input":null,"name":"build","output":null,"status":"skipped"}]},"forms":{"bind":"{:error, {:unknown_customer, \"dan\"}}","with":"{:error, {:unknown_customer, \"dan\"}}","case":"{:error, {:unknown_customer, \"dan\"}}"},"result":"{:error, {:unknown_customer, \"dan\"}}","steps":[{"input":"\"dan,500\"","name":"split","output":"{:ok, {\"dan\", \"500\"}}","status":"ok"},{"input":"\"dan\"","name":"customer","output":"{:error, {:unknown_customer, \"dan\"}}","status":"error"},{"input":null,"name":"cents","output":null,"status":"skipped"},{"input":null,"name":"build","output":null,"status":"skipped"}]},{"line":"ann;1250","check":{"result":"{:error, [field_count: 1]}","steps":[{"input":"\"ann;1250\"","name":"split","output":"{:error, {:field_count, 1}}","status":"error"},{"input":null,"name":"customer","output":null,"status":"skipped"},{"input":null,"name":"cents","output":null,"status":"skipped"},{"input":null,"name":"build","output":null,"status":"skipped"}]},"forms":{"bind":"{:error, {:field_count, 1}}","with":"{:error, {:field_count, 1}}","case":"{:error, {:field_count, 1}}"},"result":"{:error, {:field_count, 1}}","steps":[{"input":"\"ann;1250\"","name":"split","output":"{:error, {:field_count, 1}}","status":"error"},{"input":null,"name":"customer","output":null,"status":"skipped"},{"input":null,"name":"cents","output":null,"status":"skipped"},{"input":null,"name":"build","output":null,"status":"skipped"}]},{"line":"dan,abc","check":{"result":"{:error, [unknown_customer: \"dan\", bad_cents: \"abc\"]}","steps":[{"input":"\"dan,abc\"","name":"split","output":"{:ok, {\"dan\", \"abc\"}}","status":"ok"},{"input":"\"dan\"","name":"customer","output":"{:error, {:unknown_customer, \"dan\"}}","status":"error"},{"input":"\"abc\"","name":"cents","output":"{:error, {:bad_cents, \"abc\"}}","status":"error"},{"input":null,"name":"build","output":null,"status":"skipped"}]},"forms":{"bind":"{:error, {:unknown_customer, \"dan\"}}","with":"{:error, {:unknown_customer, \"dan\"}}","case":"{:error, {:unknown_customer, \"dan\"}}"},"result":"{:error, {:unknown_customer, \"dan\"}}","steps":[{"input":"\"dan,abc\"","name":"split","output":"{:ok, {\"dan\", \"abc\"}}","status":"ok"},{"input":"\"dan\"","name":"customer","output":"{:error, {:unknown_customer, \"dan\"}}","status":"error"},{"input":null,"name":"cents","output":null,"status":"skipped"},{"input":null,"name":"build","output":null,"status":"skipped"}]}]},"desk":{"code":"def totals(lines, chunk_size) do\n  lines\n  |> Enum.map(&Payment.parse/1)\n  |> Result.all()\n  |> Result.map(&Totals.of(&1, chunk_size))\nend","presets":[{"id":"good","label":"All lines are good","lines":["ann,1250","bob,300","ann,450","cy,75","bob,1200","ann,100"]},{"id":"bad","label":"Line 3 has bad cents","lines":["ann,1250","bob,300","ann,4.50","cy,75","bob,1200","ann,100"]},{"id":"two","label":"Lines 2 and 3 are bad","lines":["ann,1250","dan,300","ann,4.50","cy,75","bob,1200","ann,100"]},{"id":"none","label":"No lines","lines":[]}],"chunk_sizes":[1,2,4,6],"runs":{"bad 1":{"all":{"ok":false,"text":"{:error, {:bad_cents, \"4.50\"}}"},"chunks":null,"result":"{:error, {:bad_cents, \"4.50\"}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"bob,300","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 300}}"},{"line":"ann,4.50","ok":false,"result":"{:error, {:bad_cents, \"4.50\"}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"bad 2":{"all":{"ok":false,"text":"{:error, {:bad_cents, \"4.50\"}}"},"chunks":null,"result":"{:error, {:bad_cents, \"4.50\"}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"bob,300","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 300}}"},{"line":"ann,4.50","ok":false,"result":"{:error, {:bad_cents, \"4.50\"}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"bad 4":{"all":{"ok":false,"text":"{:error, {:bad_cents, \"4.50\"}}"},"chunks":null,"result":"{:error, {:bad_cents, \"4.50\"}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"bob,300","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 300}}"},{"line":"ann,4.50","ok":false,"result":"{:error, {:bad_cents, \"4.50\"}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"bad 6":{"all":{"ok":false,"text":"{:error, {:bad_cents, \"4.50\"}}"},"chunks":null,"result":"{:error, {:bad_cents, \"4.50\"}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"bob,300","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 300}}"},{"line":"ann,4.50","ok":false,"result":"{:error, {:bad_cents, \"4.50\"}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"good 1":{"all":{"ok":true,"text":"{:ok, [%Payment{customer: \"ann\", cents: 1250}, %Payment{customer: \"bob\", cents: 300}, %Payment{customer: \"ann\", cents: 450}, %Payment{customer: \"cy\", cents: 75}, %Payment{customer: \"bob\", cents: 1200}, %Payment{customer: \"ann\", cents: 100}]}"},"chunks":[{"totals":"%{\"ann\" => 1250}","payments":["%Payment{customer: \"ann\", cents: 1250}"]},{"totals":"%{\"bob\" => 300}","payments":["%Payment{customer: \"bob\", cents: 300}"]},{"totals":"%{\"ann\" => 450}","payments":["%Payment{customer: \"ann\", cents: 450}"]},{"totals":"%{\"cy\" => 75}","payments":["%Payment{customer: \"cy\", cents: 75}"]},{"totals":"%{\"bob\" => 1200}","payments":["%Payment{customer: \"bob\", cents: 1200}"]},{"totals":"%{\"ann\" => 100}","payments":["%Payment{customer: \"ann\", cents: 100}"]}],"result":"{:ok, %{\"ann\" => 1800, \"bob\" => 1500, \"cy\" => 75}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"bob,300","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 300}}"},{"line":"ann,450","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 450}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"good 2":{"all":{"ok":true,"text":"{:ok, [%Payment{customer: \"ann\", cents: 1250}, %Payment{customer: \"bob\", cents: 300}, %Payment{customer: \"ann\", cents: 450}, %Payment{customer: \"cy\", cents: 75}, %Payment{customer: \"bob\", cents: 1200}, %Payment{customer: \"ann\", cents: 100}]}"},"chunks":[{"totals":"%{\"ann\" => 1250, \"bob\" => 300}","payments":["%Payment{customer: \"ann\", cents: 1250}","%Payment{customer: \"bob\", cents: 300}"]},{"totals":"%{\"ann\" => 450, \"cy\" => 75}","payments":["%Payment{customer: \"ann\", cents: 450}","%Payment{customer: \"cy\", cents: 75}"]},{"totals":"%{\"ann\" => 100, \"bob\" => 1200}","payments":["%Payment{customer: \"bob\", cents: 1200}","%Payment{customer: \"ann\", cents: 100}"]}],"result":"{:ok, %{\"ann\" => 1800, \"bob\" => 1500, \"cy\" => 75}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"bob,300","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 300}}"},{"line":"ann,450","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 450}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"good 4":{"all":{"ok":true,"text":"{:ok, [%Payment{customer: \"ann\", cents: 1250}, %Payment{customer: \"bob\", cents: 300}, %Payment{customer: \"ann\", cents: 450}, %Payment{customer: \"cy\", cents: 75}, %Payment{customer: \"bob\", cents: 1200}, %Payment{customer: \"ann\", cents: 100}]}"},"chunks":[{"totals":"%{\"ann\" => 1700, \"bob\" => 300, \"cy\" => 75}","payments":["%Payment{customer: \"ann\", cents: 1250}","%Payment{customer: \"bob\", cents: 300}","%Payment{customer: \"ann\", cents: 450}","%Payment{customer: \"cy\", cents: 75}"]},{"totals":"%{\"ann\" => 100, \"bob\" => 1200}","payments":["%Payment{customer: \"bob\", cents: 1200}","%Payment{customer: \"ann\", cents: 100}"]}],"result":"{:ok, %{\"ann\" => 1800, \"bob\" => 1500, \"cy\" => 75}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"bob,300","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 300}}"},{"line":"ann,450","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 450}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"good 6":{"all":{"ok":true,"text":"{:ok, [%Payment{customer: \"ann\", cents: 1250}, %Payment{customer: \"bob\", cents: 300}, %Payment{customer: \"ann\", cents: 450}, %Payment{customer: \"cy\", cents: 75}, %Payment{customer: \"bob\", cents: 1200}, %Payment{customer: \"ann\", cents: 100}]}"},"chunks":[{"totals":"%{\"ann\" => 1800, \"bob\" => 1500, \"cy\" => 75}","payments":["%Payment{customer: \"ann\", cents: 1250}","%Payment{customer: \"bob\", cents: 300}","%Payment{customer: \"ann\", cents: 450}","%Payment{customer: \"cy\", cents: 75}","%Payment{customer: \"bob\", cents: 1200}","%Payment{customer: \"ann\", cents: 100}"]}],"result":"{:ok, %{\"ann\" => 1800, \"bob\" => 1500, \"cy\" => 75}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"bob,300","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 300}}"},{"line":"ann,450","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 450}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"none 1":{"all":{"ok":true,"text":"{:ok, []}"},"chunks":[],"result":"{:ok, %{}}","parsed":[],"same_for_all_sizes":true},"none 2":{"all":{"ok":true,"text":"{:ok, []}"},"chunks":[],"result":"{:ok, %{}}","parsed":[],"same_for_all_sizes":true},"none 4":{"all":{"ok":true,"text":"{:ok, []}"},"chunks":[],"result":"{:ok, %{}}","parsed":[],"same_for_all_sizes":true},"none 6":{"all":{"ok":true,"text":"{:ok, []}"},"chunks":[],"result":"{:ok, %{}}","parsed":[],"same_for_all_sizes":true},"two 1":{"all":{"ok":false,"text":"{:error, {:unknown_customer, \"dan\"}}"},"chunks":null,"result":"{:error, {:unknown_customer, \"dan\"}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"dan,300","ok":false,"result":"{:error, {:unknown_customer, \"dan\"}}"},{"line":"ann,4.50","ok":false,"result":"{:error, {:bad_cents, \"4.50\"}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"two 2":{"all":{"ok":false,"text":"{:error, {:unknown_customer, \"dan\"}}"},"chunks":null,"result":"{:error, {:unknown_customer, \"dan\"}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"dan,300","ok":false,"result":"{:error, {:unknown_customer, \"dan\"}}"},{"line":"ann,4.50","ok":false,"result":"{:error, {:bad_cents, \"4.50\"}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"two 4":{"all":{"ok":false,"text":"{:error, {:unknown_customer, \"dan\"}}"},"chunks":null,"result":"{:error, {:unknown_customer, \"dan\"}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"dan,300","ok":false,"result":"{:error, {:unknown_customer, \"dan\"}}"},{"line":"ann,4.50","ok":false,"result":"{:error, {:bad_cents, \"4.50\"}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true},"two 6":{"all":{"ok":false,"text":"{:error, {:unknown_customer, \"dan\"}}"},"chunks":null,"result":"{:error, {:unknown_customer, \"dan\"}}","parsed":[{"line":"ann,1250","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 1250}}"},{"line":"dan,300","ok":false,"result":"{:error, {:unknown_customer, \"dan\"}}"},{"line":"ann,4.50","ok":false,"result":"{:error, {:bad_cents, \"4.50\"}}"},{"line":"cy,75","ok":true,"result":"{:ok, %Payment{customer: \"cy\", cents: 75}}"},{"line":"bob,1200","ok":true,"result":"{:ok, %Payment{customer: \"bob\", cents: 1200}}"},{"line":"ann,100","ok":true,"result":"{:ok, %Payment{customer: \"ann\", cents: 100}}"}],"same_for_all_sizes":true}},"totals_code":"def of(payments, chunk_size) do\n  payments\n  |> Enum.chunk_every(chunk_size)\n  |> Task.async_stream(&of/1)\n  |> Enum.reduce(empty(), fn {:ok, totals}, acc -> combine(acc, totals) end)\nend"}};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const code = s => `<code>${esc(s)}</code>`;

const seg = (root, items, current, pick) => {
  root.innerHTML = items.map(([value, label]) =>
    `<button type="button" data-v="${esc(value)}" aria-pressed="${value === current}">${label}</button>`).join('');
  root.addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b || !root.contains(b)) return;
    for (const x of $$('button[data-v]', root)) x.setAttribute('aria-pressed', String(x === b));
    pick(b.dataset.v);
  });
};

const box = (d, pop = false) => {
  const p = pop ? ' pop' : '';
  const none = '<span class="cnone">empty</span>';
  switch (d.kind) {
    case 'list':
      return `<span class="cbox${p}"><span class="ctag">list</span>${d.items.map(i => box(i)).join('') || none}</span>`;
    case 'map':
      return `<span class="cbox${p}"><span class="ctag">map</span>${d.pairs.map(x =>
        `<span class="cpair"><span class="ckey">${esc(x.key)} =&gt;</span>${box(x.value)}</span>`).join('') || none}</span>`;
    case 'ok':
      return `<span class="cbox ok${p}"><span class="ctag">:ok</span>${box(d.items[0])}</span>`;
    case 'error':
      return `<span class="cbox error${p}"><span class="ctag">:error</span><span class="cerr">${esc(d.text)}</span></span>`;
    default:
      return `<span class="cval${p}">${esc(d.text)}</span>`;
  }
};

const lines = (text, classOf) => text.split('\n').map((line, i) => {
  const cls = classOf(line, i);
  return `<span class="ln${cls ? ` ${cls}` : ''}">${esc(line) || ' '}</span>`;
}).join('');

const arrow = label => `<span class="arr">${label}</span>`;

/* Payments.totals/2, step by step */
{
  const L = DATA.desk;
  const STAGES = [
    {
      flow: '1 · Parse',
      title: 'Parse each line',
      marks: ['|> Enum.map(&Payment.parse/1)'],
      pattern: '<b>Functor</b>: <code>Enum.map/2</code> on the list. Each call of <code>Payment.parse/1</code> is a <b>monad</b>: a <code>with</code> of three steps.',
      rule: () => 'Enum.map/2 keeps the structure of the list: each line gives one result, in the same order. Each Payment.parse/1 stops at its first error.'
    },
    {
      flow: '2 · Collect',
      title: 'Collect the results',
      marks: ['|> Result.all()'],
      pattern: '<b>Monad</b>: the first error stops the work.',
      rule: () => 'Result.all/1 goes through the results in order. It returns the first error, or one ok result with all payments.'
    },
    {
      flow: '3 · Chunks',
      title: 'Total each chunk in a process',
      marks: ['|> Result.map(', '|> Enum.chunk_every(chunk_size)', '|> Task.async_stream(&of/1)'],
      pattern: '<b>Functor</b>: <code>Result.map/2</code> on the result. Inside it, a <b>monoid</b>: the totals.',
      rule: () => 'Result.map/2 calls Totals.of/2 only on an ok result. Totals.of/1 adds up each chunk in its own process, from the identity element %{}.'
    },
    {
      flow: '4 · Combine',
      title: 'Combine the parts',
      marks: ['|> Result.map(', '|> Enum.reduce(empty()'],
      pattern: '<b>Monoid</b>: <code>Totals.combine/2</code> with the identity element <code>%{}</code>.',
      rule: () => 'Totals.combine/2 is associative, so the chunk size does not change the totals. For no lines, the result is the identity element %{}.'
    }
  ];
  const source = `${L.code}\n\n${L.totals_code}`;
  let preset = 'good', size = 2, stage = 0;

  $('#ln-in').innerHTML = L.presets.map(p =>
    `<button class="btn" type="button" data-v="${p.id}" aria-pressed="${p.id === preset}"><b>${esc(p.label)}</b><small>${p.lines.length ? esc(p.lines.join('  ')) : '[]'}</small></button>`).join('');
  $('#ln-in').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    for (const x of $$('button', $('#ln-in'))) x.setAttribute('aria-pressed', String(x === b));
    preset = b.dataset.v;
    stage = 0;
    draw();
  });
  seg($('#ln-size'), L.chunk_sizes.map(s => [String(s), String(s)]), String(size), v => { size = Number(v); draw(); });
  $('#ln-flow').innerHTML = STAGES.map(s => `<li>${s.flow}</li>`).join('');

  const view = (run, i) => {
    if (i === 0) {
      if (!run.parsed.length) return '<p class="out">The list is empty: <code>[]</code>. <code>Enum.map/2</code> returns <code>[]</code>.</p>';
      return `<div class="cbox block"><span class="ctag">list</span>${run.parsed.map(p =>
        `<div class="lnrow"><span>${esc(JSON.stringify(p.line))}</span><span class="${p.ok ? 'ok' : 'bad'}">${esc(p.result)}</span></div>`).join('')}</div>`;
    }
    if (i === 1) return `<p class="out${run.all.ok ? '' : ' bad'}">${esc(run.all.text)}</p>`;
    if (i === 2) {
      if (!run.chunks) return '<p class="out bad">The result is an error. <code>Result.map/2</code> does not call <code>Totals.of/2</code>, so no chunk starts.</p>';
      if (!run.chunks.length) return '<p class="out"><code>Enum.chunk_every/2</code> gives no chunks, so no Task process starts.</p>';
      return `<div class="lnchunks">${run.chunks.map((c, n) =>
        `<div class="lnchunk"><b>Chunk ${n + 1} · one Task process</b><ul>${c.payments.map(p => `<li>${esc(p)}</li>`).join('')}</ul><span class="tot">${esc(c.totals)}</span></div>`).join('')}</div>`;
    }
    const parts = run.chunks ? run.chunks.length : 0;
    const lead = !run.chunks
      ? 'No part to combine. The error of stage 2 is the result.'
      : parts
        ? `Enum.reduce/3 starts from %{} and combines ${parts} ${parts === 1 ? 'part' : 'parts'} with Totals.combine/2.`
        : 'No part to combine. Enum.reduce/3 returns its start value, the identity element %{}.';
    return `<p class="lnlead">${esc(lead)}</p><p class="out${run.chunks ? '' : ' bad'}">${esc(run.result)}</p>`;
  };

  function draw() {
    const run = L.runs[`${preset} ${size}`];
    const s = STAGES[stage];
    $$('#ln-flow li').forEach((li, i) => {
      li.className = i === stage ? 'on' : i < stage ? 'done' : '';
    });
    $('#ln-title').textContent = s.title;
    $('#ln-code').innerHTML = lines(source, line => s.marks.some(m => line.trim().startsWith(m)) ? 'hl' : '');
    $('#ln-view').innerHTML = view(run, stage);
    $('#ln-pattern').innerHTML = s.pattern;
    $('#ln-rule').textContent = s.rule(run);
    $('#ln-sizes').innerHTML = L.chunk_sizes.map(n =>
      `<tr${n === size ? ' class="cur"' : ''}><td>${n}</td><td>${esc(L.runs[`${preset} ${n}`].result)}</td></tr>`).join('');
    $('#ln-same').textContent = run.same_for_all_sizes
      ? 'Each chunk size gives the same result.'
      : 'The chunk sizes give different results.';
    $('#ln-count').textContent = `Stage ${stage + 1} of ${STAGES.length}`;
    $('#ln-prev').disabled = stage === 0;
    $('#ln-next').disabled = stage === STAGES.length - 1;
  }

  $('#ln-prev').addEventListener('click', () => { stage = Math.max(0, stage - 1); draw(); });
  $('#ln-next').addEventListener('click', () => { stage = Math.min(STAGES.length - 1, stage + 1); draw(); });
  draw();
}

/* map changes the values and keeps the structure */
{
  const F = DATA.functor;
  let container = 'list', f = 'double', g = 'add_one';

  seg($('#fn-c'), F.containers.map(c => [c.id, code(c.label)]), container, v => { container = v; draw(); });
  seg($('#fn-f'), F.firsts.map(n => [n, code(`${n}/1`)]), f, v => { f = v; draw(); });
  seg($('#fn-g'), F.seconds.map(n => [n, code(`${n}/1`)]), g, v => { g = v; draw(); });

  function draw() {
    const c = F.containers.find(x => x.id === container);
    const k = F.cases[`${container} ${f} ${g}`];
    $('#fn-rows').innerHTML = `
      <div class="fnrow"><h5>Two maps: first <code>f</code>, then <code>g</code></h5>
        <div class="fnline">${box(c.input)}${arrow(`map ${esc(f)}`)}${box(k.after_f, true)}${arrow(`map ${esc(g)}`)}${box(k.after_g, true)}</div>
        <pre>${esc(k.two)}</pre></div>
      <div class="fnrow"><h5>One map with both functions</h5>
        <div class="fnline">${box(c.input)}${arrow(`map ${esc(f)}, then ${esc(g)}`)}${box(k.after_fused, true)}</div>
        <pre>${esc(k.fused)}</pre></div>`;
    $('#fn-v').textContent = k.equal
      ? `Both rows give ${k.text}. What stays: ${c.stays}.`
      : 'The two rows give different values.';
  }
  draw();
}

/* When does each call run? */
{
  const O = DATA.order;
  const count = id => O.find(x => x.id === id).calls.length;
  let form = 'enum', shown = count(form);

  seg($('#ord-f'), O.map(o => [o.id, esc(o.label)]), form, v => { form = v; shown = count(form); draw(); });

  function draw() {
    const o = O.find(x => x.id === form);
    const n = o.calls.length;
    $('#ord-code').textContent = o.code;
    let html = '<span></span>' + o.calls.map((_, i) => `<span class="oh">call ${i + 1}</span>`).join('');
    for (const element of [1, 2, 3]) {
      html += `<span class="ol">value ${element}</span>`;
      o.calls.forEach((c, i) => {
        const on = c.element === element && i < shown;
        const cls = on ? ` ${c.fun === 'double' ? 'f' : 'g'}${i === shown - 1 ? ' cur' : ''}` : '';
        html += `<span class="oc${cls}">${on ? esc(c.call) : ''}</span>`;
      });
    }
    $('#ord-grid').innerHTML = html;
    let text = 'Select Next to run the first call.';
    if (shown) {
      const c = o.calls[shown - 1];
      text = `Call ${shown} of ${n}: ${c.call} runs for value ${c.element} of the list.`;
      if (o.between && shown === 3) text += ` The first Enum.map/2 is done. It made the intermediate list ${o.between}.`;
      if (shown === n) {
        text += ` All calls ran, and the result is ${o.result}.`;
        text += o.between ? ` The code made one intermediate list: ${o.between}.` : ' The code made no intermediate list.';
      }
    }
    $('#ord-text').textContent = text;
    $('#ord-count').textContent = `${shown} of ${n} calls`;
    $('#ord-start').disabled = shown === 0;
    $('#ord-prev').disabled = shown === 0;
    $('#ord-next').disabled = shown === n;
    $('#ord-all').disabled = shown === n;
  }

  $('#ord-prev').addEventListener('click', () => { shown = Math.max(0, shown - 1); draw(); });
  $('#ord-next').addEventListener('click', () => { shown += 1; draw(); });
  $('#ord-start').addEventListener('click', () => { shown = 0; draw(); });
  $('#ord-all').addEventListener('click', () => { shown = count(form); draw(); });
  draw();
}

/* Group the values in any way */
{
  const M = DATA.monoid;
  const LABELS = {'reduce': 'Enum.reduce/3', 'foldr': 'List.foldr/3', 'chunks of 2': 'chunks of 2', 'chunks of 4': 'chunks of 4'};
  let op = 'sum', grouping = 'reduce';

  seg($('#mo-op'), M.map(o => [o.id, code(o.label)]), op, v => { op = v; draw(); });
  seg($('#mo-g'), Object.entries(LABELS).map(([id, label]) => [id, esc(label)]), grouping, v => { grouping = v; draw(); });

  const tree = root => {
    const all = [];
    const leaves = [];
    const walk = n => {
      all.push(n);
      if (n.c) { n.c.forEach(walk); n.h = 1 + Math.max(...n.c.map(c => c.h)); } else { n.h = 0; leaves.push(n); }
    };
    walk(root);
    const width = n => Math.max(30, n.v.length * 7.6 + 14);
    let x = 0;
    for (const l of leaves) { l.w = width(l); l.x = x + l.w / 2; x += l.w + 12; }
    const place = n => {
      if (!n.c) return;
      n.c.forEach(place);
      n.x = (n.c[0].x + n.c[n.c.length - 1].x) / 2;
      n.w = width(n);
    };
    place(root);
    const left = Math.min(...all.map(n => n.x - n.w / 2));
    const right = Math.max(...all.map(n => n.x + n.w / 2));
    const row = 44, top = 8, boxH = 24;
    const y = n => top + (root.h - n.h) * row;
    const shift = 8 - left;
    const W = right - left + 16, H = top + root.h * row + boxH + 8;
    const edges = all.filter(n => n.c).flatMap(n => n.c.map(c =>
      `<line class="e" x1="${c.x + shift}" y1="${y(c)}" x2="${n.x + shift}" y2="${y(n) + boxH}"/>`)).join('');
    const nodes = all.map(n => {
      const cls = n === root ? 'n rt' : n.k === 'node' ? 'n' : n.k === 'empty' ? 'em' : 'lf';
      return `<g class="${cls}"><rect x="${n.x + shift - n.w / 2}" y="${y(n)}" width="${n.w}" height="${boxH}" rx="6"/><text x="${n.x + shift}" y="${y(n) + 16.5}" text-anchor="middle">${esc(n.v)}</text></g>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="The tree of combine calls">${edges}${nodes}</svg>`;
  };

  function draw() {
    const o = M.find(x => x.id === op);
    const g = o.groupings.find(x => x.id === grouping);
    const first = o.groupings[0].result;
    $('#mo-code').textContent = g.code;
    $('#mo-tree').innerHTML = tree(g.tree);
    $('#mo-tree').classList.toggle('bad', !o.monoid);
    $('#mo-table').innerHTML = o.groupings.map(x => {
      const same = x.result === first;
      return `<tr${x.id === grouping ? ' class="cur"' : ''}><td>${esc(LABELS[x.id])}</td><td><code>${esc(x.result)}</code></td><td class="${same ? 'yes' : 'no'}">${same ? 'yes' : 'no'}</td></tr>`;
    }).join('');
    const results = new Set(o.groupings.map(x => x.result));
    let text = o.monoid
      ? `All four groupings give ${first}. The combine operation is associative, and the identity element ${o.empty} changes nothing.`
      : `The four groupings give ${results.size} different results. Subtraction is not associative, so the grouping changes the result.`;
    if (g.combined !== g.result) text += ` Mean.value/1 turns ${g.combined} into ${g.result} at the end.`;
    $('#mo-v').textContent = text;
  }
  draw();
}

/* map puts a container inside a container */
{
  const N = DATA.nest;
  const TEXT = {
    'ok map': 'Two levels: an ok result inside an ok result. The next step gets a result, not a payment.',
    'ok bind': 'One level: Result.bind/2 returns the result of Payment.parse/1. The next step gets the payment.',
    'bad map': 'Two levels: an error result inside an ok result. The outer :ok hides the error from the next step.',
    'bad bind': 'One level: the error of the step is the result. The next bind passes it to the end.',
    'error map': 'The input is an error, so Result.map/2 does not call the step. The error stays as it is.',
    'error bind': 'The input is an error, so Result.bind/2 does not call the step. The error stays as it is.',
    'list map': 'Two levels: a list of lists. Enum.map/2 gives one list for each line.',
    'list bind': 'One level: Enum.flat_map/2 joins the lists that the step returns. Two lines give three values.'
  };
  let input = 'ok', operation = 'map';

  seg($('#ne-in'), N.map(c => [c.id, code(c.label)]), input, v => { input = v; draw(); });
  seg($('#ne-op'), [['map', 'map'], ['bind', 'bind']], operation, v => { operation = v; draw(); });

  function draw() {
    const c = N.find(x => x.id === input);
    const r = c[operation];
    const step = c.id === 'list' ? 'String.split/1' : 'Payment.parse/1';
    $('#ne-code').textContent = r.code;
    $('#ne-row').innerHTML = `${box(c.input)}${arrow(`${operation} with ${step}`)}${box(r.value, true)}`;
    $('#ne-out').textContent = r.text;
    $('#ne-v').textContent = TEXT[`${input} ${operation}`];
  }
  draw();
}

/* Step through the forms of Payment.parse/1 and the check */
{
  const MN = DATA.monad;
  const GO = [
    'func Parse(line string) (Payment, error) {',
    '\tname, amount, err := split(line)',
    '\tif err != nil {',
    '\t\treturn Payment{}, err',
    '\t}',
    '\tcustomer, err := checkCustomer(name)',
    '\tif err != nil {',
    '\t\treturn Payment{}, err',
    '\t}',
    '\tcents, err := parseCents(amount)',
    '\tif err != nil {',
    '\t\treturn Payment{}, err',
    '\t}',
    '\treturn Payment{Customer: customer, Cents: cents}, nil',
    '}'
  ].join('\n');
  const STEPS = ['split', 'customer', 'cents', 'build'];
  const FORMS = {
    with: {
      label: 'with',
      code: MN.forms.with,
      names: ['Payment.split/1', 'Payment.customer/1', 'Payment.cents/1', '%Payment{}', 'Result'],
      marks: {split: ['<- split(line)'], customer: ['<- customer(name)'], cents: ['<- cents(amount)'], build: ['{:ok, %Payment{']},
      errors: {}
    },
    case: {
      label: 'nested case',
      code: MN.forms.case,
      names: ['Payment.split/1', 'Payment.customer/1', 'Payment.cents/1', '%Payment{}', 'Result'],
      marks: {split: ['case Payment.split(line)'], customer: ['case Payment.customer(name)'], cents: ['case Payment.cents(amount)'], build: ['{:ok, cents} ->']},
      errors: {split: [14, 15], customer: [10, 11], cents: [7]}
    },
    bind: {
      label: 'Result.bind/2',
      code: MN.forms.bind,
      names: ['Payment.split/1', 'Payment.customer/1', 'Payment.cents/1', '%Payment{}', 'Result'],
      marks: {split: ['|> Payment.split()'], customer: ['|> Payment.customer()'], cents: ['|> Payment.cents()'], build: ['|> Result.map(fn cents']},
      errors: {}
    },
    go: {
      label: 'Go',
      code: GO,
      names: ['split', 'checkCustomer', 'parseCents', 'Payment{}', 'return'],
      marks: {split: [':= split(line)'], customer: [':= checkCustomer(name)'], cents: [':= parseCents(amount)'], build: ['return Payment{Customer']},
      errors: {split: [2, 3, 4], customer: [6, 7, 8], cents: [10, 11, 12]}
    },
    check: {
      label: 'check: all errors',
      code: MN.forms.check,
      names: ['Payment.split/1', 'Payment.customer/1', 'Payment.cents/1', '%Payment{}', 'Result'],
      marks: {split: ['case Payment.split(line)'], customer: ['Payment.customer(name)'], cents: ['Payment.cents(amount)'], build: ['|> Result.map(fn [customer']},
      errors: {split: [7, 8], customer: [4], cents: [4]},
      independent: true
    }
  };
  let input = MN.inputs[0].line, form = 'with', at = 0;

  seg($('#mn-in'), MN.inputs.map(i => [i.line, code(JSON.stringify(i.line))]), input, v => { input = v; at = 0; draw(); });
  seg($('#mn-form'), Object.entries(FORMS).map(([id, f]) => [id, esc(f.label)]), form, v => { form = v; draw(); });

  function draw() {
    const inp = MN.inputs.find(i => i.line === input);
    const f = FORMS[form];
    const steps = f.independent ? inp.check.steps : inp.steps;
    const result = f.independent ? inp.check.result : inp.result;
    const errors = steps.filter(s => s.status === 'error');
    const failed = errors[0];
    const failedAt = failed ? STEPS.indexOf(failed.name) : -1;
    const marked = name => line => f.marks[name].some(m => line.includes(m));

    $('#mn-st').innerHTML = f.names.map((name, j) => {
      let cls = '';
      if (j < 4 && j <= at) {
        const s = steps[j];
        cls = s.status === 'error' ? 'bad' : s.status === 'skipped' ? 'skip' : j === at ? 'on' : 'done';
      }
      if (j === 4 && at === 4) cls = failed ? 'bad' : 'on';
      return `<li class="${cls}">${esc(name)}</li>`;
    }).join('');

    let classOf = () => '';
    let io;
    if (at < 4) {
      const s = steps[at];
      const name = STEPS[at];
      if (s.status === 'ok') classOf = line => marked(name)(line) ? 'hl' : '';
      if (s.status === 'error') classOf = (line, i) => marked(name)(line) || (f.errors[name] || []).includes(i) ? 'hle' : '';
      const title = `<b>Step ${at + 1}: ${esc(f.names[at])}</b>`;
      if (s.status === 'skipped') {
        io = `${title}<p>This step does not run. An earlier step returned an error.</p>`;
      } else {
        const input = s.input === null ? 'the customer and the cents of the steps before' : s.input;
        let note = s.status === 'error'
          ? 'The step returns an error. The error goes to the end, and no other step runs.'
          : name === 'build' ? 'All steps returned ok, so the code builds the payment.' : 'The value inside the ok result goes to the next step.';
        if (f.independent && name === 'split' && s.status === 'ok') note = 'The values inside the ok result go to the next two steps.';
        if (f.independent && name === 'customer') {
          note = s.status === 'error'
            ? 'The step returns an error. The cents step does not need the customer, so it still runs.'
            : 'The step returns ok. The cents step does not need the customer.';
        }
        if (f.independent && name === 'cents') note = 'Result.collect/1 gets the results of both steps.';
        io = `${title}<dl><dt>Input</dt><dd>${esc(input)}</dd><dt>Returns</dt><dd class="${s.status === 'error' ? 'bad' : ''}">${esc(s.output)}</dd></dl><p>${note}</p>`;
      }
    } else {
      if (failed) classOf = (line, i) => marked(failed.name)(line) || (f.errors[failed.name] || []).includes(i) ? 'hle' : '';
      else classOf = line => marked('build')(line) ? 'hl' : '';
      let note = form === 'go'
        ? 'The Go function returns the payment and nil, or an empty Payment and the error.'
        : 'The three forms of Payment.parse/1 return this value for this line.';
      if (failedAt >= 0) note += ` The first error came from step ${failedAt + 1}.`;
      if (f.independent) {
        note = failed
          ? `Result.collect/1 returns the reasons of ${errors.length === 1 ? 'the error' : `all ${errors.length} errors`} in a list. Payment.parse/1 returns only the first error: ${inp.result}.`
          : 'All steps returned ok, and the result is the same as the result of Payment.parse/1.';
      }
      io = `<b>Result</b><dl><dt>Returns</dt><dd class="${failed ? 'bad' : ''}">${esc(result)}</dd></dl><p>${esc(note)}</p>`;
    }
    $('#mn-code').innerHTML = lines(f.code, classOf);
    $('#mn-io').innerHTML = io;
    $('#mn-count').textContent = at < 4 ? `Step ${at + 1} of 4` : 'Result';
    $('#mn-prev').disabled = at === 0;
    $('#mn-next').disabled = at === 4;
  }

  $('#mn-prev').addEventListener('click', () => { at = Math.max(0, at - 1); draw(); });
  $('#mn-next').addEventListener('click', () => { at = Math.min(4, at + 1); draw(); });
  draw();
}
}
