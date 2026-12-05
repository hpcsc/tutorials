defmodule(LongGreeter, [
  {:do,
   def(greet(name), [
     {:do,
      if(Kernel.==(name, ""), [
        {:do, "Hello!"},
        {:else, Kernel.<>("Hello, ", Kernel.<>(name, "!"))}
      ])}
   ])}
])
